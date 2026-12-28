"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { createClient } = require("@supabase/supabase-js");

function safeUser(row) {
  if (!row) return null;
  const courseAccess = row.role === "admin"
    ? "approved"
    : (row.course_access || row.courseAccess || "approved");
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    courseAccess
  };
}

function toPublicVoiceNote(row) {
  return {
    id: Number(row.id),
    title: row.title,
    titleHi: row.title_hi || null,
    description: row.description || "",
    descriptionHi: row.description_hi || null,
    category: row.category || "Voice Notes",
    playlistName: row.playlist_name || "Voice Note Playlist",
    date: row.note_date,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes) || 0,
    audioUrl: `/api/voice-notes/${row.id}/audio`,
    isSeed: row.source_kind === "seed",
    createdAt: row.created_at
  };
}

function toPublicVideoItem(row) {
  return {
    id: Number(row.id),
    title: row.title,
    titleHi: row.title_hi || null,
    description: row.description || "",
    descriptionHi: row.description_hi || null,
    category: row.category || "Daily Videos",
    playlistName: row.playlist_name || "Video Playlist",
    date: row.video_date,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: Number(row.size_bytes) || 0,
    videoUrl: `/api/video-playlist/${row.id}/video`,
    isSeed: row.source_kind === "seed",
    createdAt: row.created_at
  };
}

function createSqliteStore({ db, voiceNotesDir, videoPlaylistDir }) {
  return {
    kind: "sqlite",
    maxVideoBytes: 150 * 1024 * 1024,
    db,
    close() {
      db.close();
    },

    async getMeta(key) {
      const row = db.prepare("SELECT value FROM app_meta WHERE key = ?").get(key);
      return row ? row.value : null;
    },
    async setMeta(key, value) {
      db.prepare("INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)").run(key, String(value));
    },

    async getSessionUser(tokenHash) {
      const row = db.prepare(`
        SELECT users.id, users.name, users.email, users.role, users.course_access, sessions.expires_at
        FROM sessions JOIN users ON users.id = sessions.user_id
        WHERE sessions.token_hash = ?
      `).get(tokenHash);
      if (!row) return null;
      if (Number(row.expires_at) <= Date.now()) {
        db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
        return null;
      }
      return safeUser(row);
    },
    async createSession(tokenHash, userId, expiresAt) {
      db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
        .run(tokenHash, userId, expiresAt);
    },
    async deleteSession(tokenHash) {
      db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    },

    async getUserByEmail(email) {
      return db.prepare("SELECT id, name, email, password_hash, role, course_access FROM users WHERE email = ?").get(email) || null;
    },
    async getUserById(userId) {
      return db.prepare("SELECT id, name, email, role, course_access, created_at FROM users WHERE id = ?").get(userId) || null;
    },
    async createUser({ name, email, passwordHash, createdAt, courseAccess }) {
      try {
        const result = db.prepare(
          "INSERT INTO users (name, email, password_hash, created_at, course_access) VALUES (?, ?, ?, ?, ?)"
        ).run(name, email, passwordHash, createdAt, courseAccess);
        return safeUser({ id: result.lastInsertRowid, name, email, role: "student", course_access: courseAccess });
      } catch (error) {
        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
          const duplicate = new Error("An account with that email already exists.");
          duplicate.code = "DUPLICATE_EMAIL";
          throw duplicate;
        }
        throw error;
      }
    },
    async listUsers() {
      const rows = db.prepare(`
        SELECT id, name, email, role, course_access, created_at
        FROM users
        ORDER BY role DESC, created_at DESC, id DESC
      `).all();
      return rows.map((row) => ({ ...safeUser(row), createdAt: row.created_at }));
    },
    async updateUserCourseAccess(userId, courseAccess) {
      db.prepare("UPDATE users SET course_access = ? WHERE id = ?").run(courseAccess, userId);
      const updated = db.prepare("SELECT id, name, email, role, course_access, created_at FROM users WHERE id = ?").get(userId);
      return updated ? { ...safeUser(updated), createdAt: updated.created_at } : null;
    },
    async updateUserPasswordHash(userId, passwordHash, revokeSessions = false) {
      db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(passwordHash, userId);
      if (revokeSessions) {
        db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
      }
    },

    async getActiveEnrollmentIds(userId) {
      const now = new Date().toISOString();
      return db.prepare(`
        SELECT course_id FROM enrollments
        WHERE user_id = ? AND (expires_at IS NULL OR julianday(expires_at) > julianday(?))
      `).all(userId, now).map((row) => row.course_id);
    },
    async hasActiveEnrollment(userId, courseId) {
      const now = new Date().toISOString();
      return Boolean(db.prepare(`
        SELECT 1 FROM enrollments
        WHERE user_id = ? AND course_id = ?
          AND (expires_at IS NULL OR julianday(expires_at) > julianday(?))
      `).get(userId, courseId, now));
    },
    async getCompletedLessonIds(userId) {
      return db.prepare("SELECT lesson_id FROM lesson_progress WHERE user_id = ?")
        .all(userId).map((row) => row.lesson_id);
    },
    async markLessonComplete(userId, lessonId, courseLessonIds) {
      db.prepare("INSERT OR IGNORE INTO lesson_progress (user_id, lesson_id, completed_at) VALUES (?, ?, ?)")
        .run(userId, lessonId, new Date().toISOString());
      return db.prepare(`
        SELECT COUNT(*) AS count FROM lesson_progress
        WHERE user_id = ? AND lesson_id IN (${courseLessonIds.map(() => "?").join(",")})
      `).get(userId, ...courseLessonIds).count;
    },

    async createOrder({ gatewayOrderId, userId, courseId, amountPaise, createdAt }) {
      db.prepare(`
        INSERT INTO orders (gateway_order_id, user_id, course_id, amount_paise, status, created_at)
        VALUES (?, ?, ?, ?, 'pending', ?)
      `).run(gatewayOrderId, userId, courseId, amountPaise, createdAt);
    },
    async getOrderByGatewayId(gatewayOrderId, userId = null) {
      if (userId !== null) {
        return db.prepare("SELECT * FROM orders WHERE gateway_order_id = ? AND user_id = ?")
          .get(gatewayOrderId, userId) || null;
      }
      return db.prepare("SELECT * FROM orders WHERE gateway_order_id = ?").get(gatewayOrderId) || null;
    },
    async completeOrderAndEnroll({ orderId, paymentId, userId, courseId, enrolledAt, expiresAt }) {
      const complete = db.transaction(() => {
        db.prepare("UPDATE orders SET status = 'paid', payment_id = ? WHERE gateway_order_id = ? AND status = 'pending'")
          .run(paymentId, orderId);
        db.prepare(`
          INSERT INTO enrollments (user_id, course_id, payment_id, enrolled_at, expires_at)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(user_id, course_id) DO UPDATE SET
            payment_id = excluded.payment_id,
            enrolled_at = excluded.enrolled_at,
            expires_at = excluded.expires_at
        `).run(userId, courseId, paymentId, enrolledAt, expiresAt);
      });
      complete();
    },

    async listDoubts(user) {
      const rows = user.role === "admin"
        ? db.prepare(`
          SELECT doubts.id, doubts.user_id, doubts.topic, doubts.question, doubts.status,
            doubts.created_at, doubts.updated_at, doubts.image_mime_type IS NOT NULL AS has_image,
            users.name AS author_name
          FROM doubts JOIN users ON users.id = doubts.user_id
          ORDER BY doubts.created_at DESC
        `).all()
        : db.prepare(`
          SELECT doubts.id, doubts.user_id, doubts.topic, doubts.question, doubts.status,
            doubts.created_at, doubts.updated_at, doubts.image_mime_type IS NOT NULL AS has_image,
            users.name AS author_name
          FROM doubts JOIN users ON users.id = doubts.user_id
          WHERE doubts.status = 'answered' OR doubts.user_id = ?
          ORDER BY doubts.created_at DESC
        `).all(user.id);
      if (rows.length === 0) return [];

      const placeholders = rows.map(() => "?").join(", ");
      const replies = db.prepare(`
        SELECT doubt_replies.id, doubt_replies.doubt_id, doubt_replies.user_id,
          doubt_replies.message, doubt_replies.created_at, users.name AS author_name, users.role AS author_role
        FROM doubt_replies JOIN users ON users.id = doubt_replies.user_id
        WHERE doubt_replies.doubt_id IN (${placeholders})
        ORDER BY doubt_replies.created_at, doubt_replies.id
      `).all(...rows.map((row) => row.id));
      const repliesByDoubt = new Map();
      for (const reply of replies) {
        const list = repliesByDoubt.get(reply.doubt_id) || [];
        list.push({
          id: reply.id,
          message: reply.message,
          createdAt: reply.created_at,
          isOfficial: reply.author_role === "admin",
          authorName: user.role === "admin" ? reply.author_name : null
        });
        repliesByDoubt.set(reply.doubt_id, list);
      }

      return rows.map((row) => ({
        id: row.id,
        topic: row.topic,
        question: row.question,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        isMine: row.user_id === user.id,
        authorName: user.role === "admin" || row.user_id === user.id ? row.author_name : null,
        imageUrl: row.has_image ? `/api/doubts/${row.id}/image` : null,
        replies: repliesByDoubt.get(row.id) || []
      }));
    },
    async createDoubt({ userId, topic, question, image, now }) {
      const result = db.prepare(`
        INSERT INTO doubts (user_id, topic, question, status, created_at, updated_at, image_mime_type, image_data)
        VALUES (?, ?, ?, 'pending', ?, ?, ?, ?)
      `).run(userId, topic, question, now, now, image?.mimeType || null, image?.data || null);
      return Number(result.lastInsertRowid);
    },
    async getDoubtImage(doubtId, user) {
      const doubt = db.prepare("SELECT * FROM doubts WHERE id = ?").get(doubtId);
      const canRead = doubt && (
        user.role === "admin" || doubt.user_id === user.id || doubt.status === "answered"
      );
      if (!canRead || !doubt.image_data) return null;
      return { mimeType: doubt.image_mime_type, data: doubt.image_data };
    },
    async getDoubtById(doubtId) {
      return db.prepare("SELECT id, status FROM doubts WHERE id = ?").get(doubtId) || null;
    },
    async hasDoubtReplies(doubtId) {
      return Boolean(db.prepare("SELECT 1 FROM doubt_replies WHERE doubt_id = ? LIMIT 1").get(doubtId));
    },
    async addDoubtReply({ doubtId, userId, message, now }) {
      const saveReply = db.transaction(() => {
        const result = db.prepare(
          "INSERT INTO doubt_replies (doubt_id, user_id, message, created_at) VALUES (?, ?, ?, ?)"
        ).run(doubtId, userId, message, now);
        db.prepare("UPDATE doubts SET status = 'answered', updated_at = ? WHERE id = ?").run(now, doubtId);
        return Number(result.lastInsertRowid);
      });
      return saveReply();
    },
    async updateDoubtStatus(doubtId, status, now) {
      db.prepare("UPDATE doubts SET status = ?, updated_at = ? WHERE id = ?").run(status, now, doubtId);
    },

    async listVoiceNotes() {
      const rows = db.prepare(`
        SELECT id, title, title_hi, description, description_hi, category, playlist_name,
          note_date, file_name, source_kind, mime_type, size_bytes, created_at
        FROM voice_notes
        ORDER BY note_date DESC, created_at DESC, id DESC
      `).all();
      return rows.map(toPublicVoiceNote);
    },
    async getVoiceNoteById(voiceNoteId) {
      return db.prepare("SELECT * FROM voice_notes WHERE id = ?").get(voiceNoteId) || null;
    },
    async createVoiceNote({ title, description, category, noteDate, displayFileName, ext, mimeType, buffer, userId, createdAt }) {
      fs.mkdirSync(voiceNotesDir, { recursive: true });
      const storageKey = `${crypto.randomUUID()}${ext}`;
      const filePath = path.join(voiceNotesDir, storageKey);
      fs.writeFileSync(filePath, buffer);
      try {
        const result = db.prepare(`
          INSERT INTO voice_notes (
            title, title_hi, description, description_hi, category, playlist_name,
            note_date, file_name, storage_key, source_kind, mime_type, size_bytes, uploaded_by, created_at
          ) VALUES (?, NULL, ?, NULL, ?, 'Voice Note Playlist', ?, ?, ?, 'upload', ?, ?, ?, ?)
        `).run(title, description, category, noteDate, displayFileName, storageKey, mimeType, buffer.length, userId, createdAt);
        const inserted = db.prepare("SELECT * FROM voice_notes WHERE id = ?").get(result.lastInsertRowid);
        return toPublicVoiceNote(inserted);
      } catch (error) {
        try { fs.unlinkSync(filePath); } catch { /* ignore cleanup error */ }
        throw error;
      }
    },
    async getVoiceNoteMediaTarget(note) {
      return { type: "local", dir: voiceNotesDir, storageKey: note.storage_key };
    },
    async deleteVoiceNote(note) {
      db.prepare("DELETE FROM voice_notes WHERE id = ?").run(note.id);
      if (note.source_kind === "upload") {
        const safeFileName = path.basename(note.storage_key);
        const filePath = path.resolve(voiceNotesDir, safeFileName);
        if (filePath.startsWith(`${voiceNotesDir}${path.sep}`)) {
          try { fs.unlinkSync(filePath); } catch { /* ignore missing file */ }
        }
      }
    },

    async listVideos() {
      const rows = db.prepare(`
        SELECT id, title, title_hi, description, description_hi, category, playlist_name,
          video_date, file_name, source_kind, mime_type, size_bytes, created_at
        FROM video_playlist
        ORDER BY video_date DESC, created_at DESC, id DESC
      `).all();
      return rows.map(toPublicVideoItem);
    },
    async getVideoById(videoId) {
      return db.prepare("SELECT * FROM video_playlist WHERE id = ?").get(videoId) || null;
    },
    async createVideo({ title, description, category, videoDate, displayFileName, ext, mimeType, buffer, userId, createdAt }) {
      fs.mkdirSync(videoPlaylistDir, { recursive: true });
      const storageKey = `${crypto.randomUUID()}${ext}`;
      const filePath = path.join(videoPlaylistDir, storageKey);
      fs.writeFileSync(filePath, buffer);
      try {
        const result = db.prepare(`
          INSERT INTO video_playlist (
            title, title_hi, description, description_hi, category, playlist_name,
            video_date, file_name, storage_key, source_kind, mime_type, size_bytes, uploaded_by, created_at
          ) VALUES (?, NULL, ?, NULL, ?, 'Video Playlist', ?, ?, ?, 'upload', ?, ?, ?, ?)
        `).run(title, description, category, videoDate, displayFileName, storageKey, mimeType, buffer.length, userId, createdAt);
        const inserted = db.prepare("SELECT * FROM video_playlist WHERE id = ?").get(result.lastInsertRowid);
        return toPublicVideoItem(inserted);
      } catch (error) {
        try { fs.unlinkSync(filePath); } catch { /* ignore cleanup error */ }
        throw error;
      }
    },
    async getVideoMediaTarget(item) {
      return { type: "local", dir: videoPlaylistDir, storageKey: item.storage_key };
    },
    async deleteVideo(item) {
      db.prepare("DELETE FROM video_playlist WHERE id = ?").run(item.id);
      if (item.source_kind === "upload") {
        const safeFileName = path.basename(item.storage_key);
        const filePath = path.resolve(videoPlaylistDir, safeFileName);
        if (filePath.startsWith(`${videoPlaylistDir}${path.sep}`)) {
          try { fs.unlinkSync(filePath); } catch { /* ignore missing file */ }
        }
      }
    }
  };
}

function throwIfError(result) {
  if (result.error) throw result.error;
  return result.data;
}

function createSupabaseStore({ url, serviceRoleKey }) {
  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  return {
    kind: "supabase",
    url,
    maxVideoBytes: 50 * 1024 * 1024,
    db: null,
    close() {},

    async getMeta(key) {
      const data = throwIfError(
        await supabase.from("app_meta").select("value").eq("key", key).maybeSingle()
      );
      return data ? data.value : null;
    },
    async setMeta(key, value) {
      throwIfError(
        await supabase.from("app_meta").upsert({ key, value: String(value) }, { onConflict: "key" })
      );
    },

    async getSessionUser(tokenHash) {
      const session = throwIfError(
        await supabase.from("sessions").select("user_id, expires_at").eq("token_hash", tokenHash).maybeSingle()
      );
      if (!session) return null;
      if (Number(session.expires_at) <= Date.now()) {
        await supabase.from("sessions").delete().eq("token_hash", tokenHash);
        return null;
      }
      const user = throwIfError(
        await supabase.from("users").select("id, name, email, role, course_access").eq("id", session.user_id).maybeSingle()
      );
      return user ? safeUser(user) : null;
    },
    async createSession(tokenHash, userId, expiresAt) {
      throwIfError(
        await supabase.from("sessions").insert({ token_hash: tokenHash, user_id: userId, expires_at: expiresAt })
      );
    },
    async deleteSession(tokenHash) {
      throwIfError(await supabase.from("sessions").delete().eq("token_hash", tokenHash));
    },

    async getUserByEmail(email) {
      return throwIfError(
        await supabase.from("users").select("id, name, email, password_hash, role, course_access").eq("email", email).maybeSingle()
      );
    },
    async getUserById(userId) {
      return throwIfError(
        await supabase.from("users").select("id, name, email, role, course_access, created_at").eq("id", userId).maybeSingle()
      );
    },
    async createUser({ name, email, passwordHash, createdAt, courseAccess }) {
      const result = await supabase
        .from("users")
        .insert({ name, email, password_hash: passwordHash, created_at: createdAt, role: "student", course_access: courseAccess })
        .select("id, name, email, role, course_access")
        .single();
      if (result.error) {
        if (result.error.code === "23505") {
          const duplicate = new Error("An account with that email already exists.");
          duplicate.code = "DUPLICATE_EMAIL";
          throw duplicate;
        }
        throw result.error;
      }
      return safeUser(result.data);
    },
    async listUsers() {
      const rows = throwIfError(
        await supabase
          .from("users")
          .select("id, name, email, role, course_access, created_at")
          .order("role", { ascending: false })
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
      );
      return rows.map((row) => ({ ...safeUser(row), createdAt: row.created_at }));
    },
    async updateUserCourseAccess(userId, courseAccess) {
      const updated = throwIfError(
        await supabase
          .from("users")
          .update({ course_access: courseAccess })
          .eq("id", userId)
          .select("id, name, email, role, course_access, created_at")
          .maybeSingle()
      );
      return updated ? { ...safeUser(updated), createdAt: updated.created_at } : null;
    },
    async updateUserPasswordHash(userId, passwordHash, revokeSessions = false) {
      throwIfError(
        await supabase.from("users").update({ password_hash: passwordHash }).eq("id", userId)
      );
      if (revokeSessions) {
        throwIfError(await supabase.from("sessions").delete().eq("user_id", userId));
      }
    },

    async getActiveEnrollmentIds(userId) {
      const now = new Date().toISOString();
      const rows = throwIfError(
        await supabase
          .from("enrollments")
          .select("course_id, expires_at")
          .eq("user_id", userId)
          .or(`expires_at.is.null,expires_at.gt.${now}`)
      );
      return rows.map((row) => row.course_id);
    },
    async hasActiveEnrollment(userId, courseId) {
      const now = new Date().toISOString();
      const row = throwIfError(
        await supabase
          .from("enrollments")
          .select("course_id")
          .eq("user_id", userId)
          .eq("course_id", courseId)
          .or(`expires_at.is.null,expires_at.gt.${now}`)
          .maybeSingle()
      );
      return Boolean(row);
    },
    async getCompletedLessonIds(userId) {
      const rows = throwIfError(
        await supabase.from("lesson_progress").select("lesson_id").eq("user_id", userId)
      );
      return rows.map((row) => row.lesson_id);
    },
    async markLessonComplete(userId, lessonId, courseLessonIds) {
      throwIfError(
        await supabase
          .from("lesson_progress")
          .upsert({ user_id: userId, lesson_id: lessonId, completed_at: new Date().toISOString() }, { onConflict: "user_id,lesson_id", ignoreDuplicates: true })
      );
      const countRes = await supabase
        .from("lesson_progress")
        .select("lesson_id", { count: "exact", head: true })
        .eq("user_id", userId)
        .in("lesson_id", courseLessonIds);
      if (countRes.error) throw countRes.error;
      return countRes.count || 0;
    },

    async createOrder({ gatewayOrderId, userId, courseId, amountPaise, createdAt }) {
      throwIfError(
        await supabase.from("orders").insert({
          gateway_order_id: gatewayOrderId,
          user_id: userId,
          course_id: courseId,
          amount_paise: amountPaise,
          status: "pending",
          created_at: createdAt
        })
      );
    },
    async getOrderByGatewayId(gatewayOrderId, userId = null) {
      let query = supabase.from("orders").select("*").eq("gateway_order_id", gatewayOrderId);
      if (userId !== null) query = query.eq("user_id", userId);
      return throwIfError(await query.maybeSingle());
    },
    async completeOrderAndEnroll({ orderId, paymentId, userId, courseId, enrolledAt, expiresAt }) {
      throwIfError(
        await supabase
          .from("orders")
          .update({ status: "paid", payment_id: paymentId })
          .eq("gateway_order_id", orderId)
          .eq("status", "pending")
      );
      throwIfError(
        await supabase
          .from("enrollments")
          .upsert({
            user_id: userId,
            course_id: courseId,
            payment_id: paymentId,
            enrolled_at: enrolledAt,
            expires_at: expiresAt
          }, { onConflict: "user_id,course_id" })
      );
    },

    async listDoubts(user) {
      let query = supabase
        .from("doubts")
        .select("id, user_id, topic, question, status, created_at, updated_at, image_mime_type, image_storage_key, users(name)")
        .order("created_at", { ascending: false });
      if (user.role !== "admin") {
        query = query.or(`status.eq.answered,user_id.eq.${user.id}`);
      }
      const rows = throwIfError(await query);
      if (rows.length === 0) return [];

      const replies = throwIfError(
        await supabase
          .from("doubt_replies")
          .select("id, doubt_id, user_id, message, created_at, users(name, role)")
          .in("doubt_id", rows.map((row) => row.id))
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
      );
      const repliesByDoubt = new Map();
      for (const reply of replies) {
        const list = repliesByDoubt.get(reply.doubt_id) || [];
        list.push({
          id: Number(reply.id),
          message: reply.message,
          createdAt: reply.created_at,
          isOfficial: reply.users?.role === "admin",
          authorName: user.role === "admin" ? (reply.users?.name || null) : null
        });
        repliesByDoubt.set(reply.doubt_id, list);
      }

      return rows.map((row) => ({
        id: Number(row.id),
        topic: row.topic,
        question: row.question,
        status: row.status,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        isMine: Number(row.user_id) === Number(user.id),
        authorName: user.role === "admin" || Number(row.user_id) === Number(user.id)
          ? (row.users?.name || null)
          : null,
        imageUrl: row.image_mime_type && row.image_storage_key ? `/api/doubts/${row.id}/image` : null,
        replies: repliesByDoubt.get(row.id) || []
      }));
    },
    async createDoubt({ userId, topic, question, image, now }) {
      let storageKey = null;
      if (image) {
        const ext = image.mimeType === "image/png" ? ".png" : image.mimeType === "image/webp" ? ".webp" : ".jpg";
        storageKey = `${crypto.randomUUID()}${ext}`;
        const uploadRes = await supabase.storage
          .from("doubt-images")
          .upload(storageKey, image.data, { contentType: image.mimeType, upsert: false });
        if (uploadRes.error) throw uploadRes.error;
      }
      try {
        const inserted = throwIfError(
          await supabase
            .from("doubts")
            .insert({
              user_id: userId,
              topic,
              question,
              status: "pending",
              created_at: now,
              updated_at: now,
              image_mime_type: image?.mimeType || null,
              image_storage_key: storageKey
            })
            .select("id")
            .single()
        );
        return Number(inserted.id);
      } catch (error) {
        if (storageKey) {
          await supabase.storage.from("doubt-images").remove([storageKey]).catch(() => {});
        }
        throw error;
      }
    },
    async getDoubtImage(doubtId, user) {
      const doubt = throwIfError(
        await supabase.from("doubts").select("user_id, status, image_mime_type, image_storage_key").eq("id", doubtId).maybeSingle()
      );
      const canRead = doubt && (
        user.role === "admin" || Number(doubt.user_id) === Number(user.id) || doubt.status === "answered"
      );
      if (!canRead || !doubt.image_storage_key || !doubt.image_mime_type) return null;
      const download = await supabase.storage.from("doubt-images").download(doubt.image_storage_key);
      if (download.error || !download.data) return null;
      const data = Buffer.from(await download.data.arrayBuffer());
      return { mimeType: doubt.image_mime_type, data };
    },
    async getDoubtById(doubtId) {
      return throwIfError(
        await supabase.from("doubts").select("id, status").eq("id", doubtId).maybeSingle()
      );
    },
    async hasDoubtReplies(doubtId) {
      const countRes = await supabase
        .from("doubt_replies")
        .select("id", { count: "exact", head: true })
        .eq("doubt_id", doubtId);
      if (countRes.error) throw countRes.error;
      return (countRes.count || 0) > 0;
    },
    async addDoubtReply({ doubtId, userId, message, now }) {
      const inserted = throwIfError(
        await supabase
          .from("doubt_replies")
          .insert({ doubt_id: doubtId, user_id: userId, message, created_at: now })
          .select("id")
          .single()
      );
      throwIfError(
        await supabase.from("doubts").update({ status: "answered", updated_at: now }).eq("id", doubtId)
      );
      return Number(inserted.id);
    },
    async updateDoubtStatus(doubtId, status, now) {
      throwIfError(
        await supabase.from("doubts").update({ status, updated_at: now }).eq("id", doubtId)
      );
    },

    async listVoiceNotes() {
      const rows = throwIfError(
        await supabase
          .from("voice_notes")
          .select("id, title, title_hi, description, description_hi, category, playlist_name, note_date, file_name, source_kind, mime_type, size_bytes, created_at")
          .order("note_date", { ascending: false })
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
      );
      return rows.map(toPublicVoiceNote);
    },
    async getVoiceNoteById(voiceNoteId) {
      return throwIfError(
        await supabase.from("voice_notes").select("*").eq("id", voiceNoteId).maybeSingle()
      );
    },
    async createVoiceNote({ title, description, category, noteDate, displayFileName, ext, mimeType, buffer, userId, createdAt }) {
      const storageKey = `${crypto.randomUUID()}${ext}`;
      const uploadRes = await supabase.storage
        .from("voice-notes")
        .upload(storageKey, buffer, { contentType: mimeType, upsert: false });
      if (uploadRes.error) throw uploadRes.error;
      try {
        const inserted = throwIfError(
          await supabase
            .from("voice_notes")
            .insert({
              title,
              title_hi: null,
              description,
              description_hi: null,
              category,
              playlist_name: "Voice Note Playlist",
              note_date: noteDate,
              file_name: displayFileName,
              storage_key: storageKey,
              source_kind: "upload",
              mime_type: mimeType,
              size_bytes: buffer.length,
              uploaded_by: userId,
              created_at: createdAt
            })
            .select("*")
            .single()
        );
        return toPublicVoiceNote(inserted);
      } catch (error) {
        await supabase.storage.from("voice-notes").remove([storageKey]).catch(() => {});
        throw error;
      }
    },
    async getVoiceNoteMediaTarget(note) {
      const signed = await supabase.storage.from("voice-notes").createSignedUrl(note.storage_key, 120);
      if (signed.error || !signed.data?.signedUrl) {
        throw signed.error || new Error("Could not create signed URL for voice note.");
      }
      return { type: "redirect", url: signed.data.signedUrl };
    },
    async deleteVoiceNote(note) {
      throwIfError(await supabase.from("voice_notes").delete().eq("id", note.id));
      if (note.source_kind === "upload") {
        await supabase.storage.from("voice-notes").remove([note.storage_key]).catch(() => {});
      }
    },

    async listVideos() {
      const rows = throwIfError(
        await supabase
          .from("video_playlist")
          .select("id, title, title_hi, description, description_hi, category, playlist_name, video_date, file_name, source_kind, mime_type, size_bytes, created_at")
          .order("video_date", { ascending: false })
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
      );
      return rows.map(toPublicVideoItem);
    },
    async getVideoById(videoId) {
      return throwIfError(
        await supabase.from("video_playlist").select("*").eq("id", videoId).maybeSingle()
      );
    },
    async createVideo({ title, description, category, videoDate, displayFileName, ext, mimeType, buffer, userId, createdAt }) {
      const storageKey = `${crypto.randomUUID()}${ext}`;
      const uploadRes = await supabase.storage
        .from("video-playlist")
        .upload(storageKey, buffer, { contentType: mimeType, upsert: false });
      if (uploadRes.error) throw uploadRes.error;
      try {
        const inserted = throwIfError(
          await supabase
            .from("video_playlist")
            .insert({
              title,
              title_hi: null,
              description,
              description_hi: null,
              category,
              playlist_name: "Video Playlist",
              video_date: videoDate,
              file_name: displayFileName,
              storage_key: storageKey,
              source_kind: "upload",
              mime_type: mimeType,
              size_bytes: buffer.length,
              uploaded_by: userId,
              created_at: createdAt
            })
            .select("*")
            .single()
        );
        return toPublicVideoItem(inserted);
      } catch (error) {
        await supabase.storage.from("video-playlist").remove([storageKey]).catch(() => {});
        throw error;
      }
    },
    async getVideoMediaTarget(item) {
      const signed = await supabase.storage.from("video-playlist").createSignedUrl(item.storage_key, 120);
      if (signed.error || !signed.data?.signedUrl) {
        throw signed.error || new Error("Could not create signed URL for video.");
      }
      return { type: "redirect", url: signed.data.signedUrl };
    },
    async deleteVideo(item) {
      throwIfError(await supabase.from("video_playlist").delete().eq("id", item.id));
      if (item.source_kind === "upload") {
        await supabase.storage.from("video-playlist").remove([item.storage_key]).catch(() => {});
      }
    }
  };
}

module.exports = {
  safeUser,
  toPublicVoiceNote,
  toPublicVideoItem,
  createSqliteStore,
  createSupabaseStore
};
