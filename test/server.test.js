"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const Database = require("better-sqlite3");
const request = require("supertest");
const { createApp } = require("../server");

const credentialNames = ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"];
const savedCredentials = Object.fromEntries(credentialNames.map((name) => [name, process.env[name]]));
let temporaryDirectory;
let app;
let browser;

test.before(() => {
  credentialNames.forEach((name) => delete process.env[name]);
});

test.beforeEach(() => {
  credentialNames.forEach((name) => delete process.env[name]);
  temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "learnloop-test-"));
  app = createApp({ dbPath: path.join(temporaryDirectory, "test.sqlite") });
  browser = request.agent(app);
});

test.afterEach(() => {
  app.locals.close();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  credentialNames.forEach((name) => delete process.env[name]);
});

test.after(() => {
  credentialNames.forEach((name) => {
    if (savedCredentials[name] === undefined) delete process.env[name];
    else process.env[name] = savedCredentials[name];
  });
});

test("health and course catalog are available without exposing lesson media", async () => {
  const health = await browser.get("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.body.ok, true);
  assert.equal(health.body.storage, "sqlite");

  const catalog = await browser.get("/api/courses?q=python");
  assert.equal(catalog.status, 200);
  assert.equal(catalog.body.courses.length, 1);
  assert.equal(catalog.body.courses[0].id, "python");
  assert.equal("lessons" in catalog.body.courses[0], false);
  assert.equal("videoId" in catalog.body.courses[0], false);

  const allCourses = await browser.get("/api/courses");
  const marketingCourse = allCourses.body.courses.find((course) => course.id === "digital-marketing");
  const communicationCourse = allCourses.body.courses.find((course) => course.id === "career-communication");
  const standardCourse = allCourses.body.courses.find((course) => course.id === "web-design");
  assert.deepEqual(
    [marketingCourse.priceInr, marketingCourse.mrpInr, marketingCourse.discountPercent, marketingCourse.validityDays],
    [629, 899, 30, 365]
  );
  assert.deepEqual(
    [communicationCourse.priceInr, communicationCourse.mrpInr, communicationCourse.discountPercent],
    [419, 599, 30]
  );
  assert.deepEqual(
    [standardCourse.priceInr, standardCourse.mrpInr, standardCourse.discountPercent],
    [799, null, 0]
  );

  const categories = await browser.get("/api/categories");
  assert.deepEqual(categories.body.categories, [
    "Design", "Development", "Data", "Business", "Career", "Government Exams"
  ]);

  const examCourses = await browser.get("/api/courses?category=Government%20Exams");
  assert.equal(examCourses.body.courses.length, 6);
  assert.ok(examCourses.body.courses.some((course) => course.title.includes("UPSC")));

  const demos = await browser.get("/api/demo-classes");
  assert.equal(demos.body.demoClasses.length, 3);
  assert.ok(demos.body.demoClasses.every((demo) => (demo.videoId || demo.videoUrl) && demo.duration));
  assert.equal(demos.body.demoClasses[0].videoUrl, "/media/the-pcstudio-demo.mp4?v=6");
});

test("browser settings load the central config and both language dictionaries", async () => {
  const page = await browser.get("/").expect(200);
  assert.ok(page.text.indexOf("/config.js") < page.text.indexOf("/translations.js"));
  assert.ok(page.text.indexOf("/translations.js") < page.text.indexOf("/app.js"));
  assert.match(page.text, /id="enquiry-form"/);
  assert.match(page.text, /id="enquiry-draft-link"/);
  assert.match(page.text, /data-config-link="WHATSAPP_LINK"/);
  assert.match(page.text, /data-config-link="PRIVACY_POLICY_URL"/);
  assert.match(page.text, /data-config-link="TERM_URL"/);
  assert.match(page.text, /data-config-link="REFUND_POLICY_URL"/);
  assert.match(page.headers["content-security-policy"], /frame-src 'self' blob: https:/);
  assert.match(page.headers["content-security-policy"], /img-src 'self' data: blob:/);
  assert.match(page.headers["content-security-policy"], /media-src 'self' blob: https:/);
  const config = await browser.get("/config.js").expect(200);
  assert.match(config.text, /WHATSAPP_LINK/);
  assert.match(config.text, /CONTACT_EMAIL/);
  assert.match(config.text, /PRIVACY_POLICY_URL/);
  assert.match(config.text, /TERM_URL/);
  assert.match(config.text, /REFUND_POLICY_URL/);
  assert.ok(config.text.includes('WHATSAPP_LINK: "https://api.whatsapp.com/send/?phone=919532124821&text&type=phone_number&app_absent=0"'));
  assert.ok(config.text.includes('CONTACT_EMAIL: "tactwithpc@gmail.com"'));
  assert.ok(config.text.includes('CONTACT_PHONE: "+91 9532124821"'));
  assert.ok(config.text.includes('PRIVACY_POLICY_URL: "/policy.html?policy=privacy"'));
  assert.ok(config.text.includes('TERM_URL: "/policy.html?policy=terms"'));
  assert.ok(config.text.includes('REFUND_POLICY_URL: "/policy.html?policy=refund"'));
  const translations = await browser.get("/translations.js").expect(200);
  assert.match(translations.text, /\ben:\s*\{/);
  assert.match(translations.text, /\bhi:\s*\{/);
  assert.match(translations.text, /"contact\.invalidContact"/);
  assert.match(translations.text, /"whatsapp\.floatLabel"/);
});

test("editable policy content and dedicated policy page are served", async () => {
  const page = await browser.get("/policy.html?policy=privacy").expect(200);
  assert.match(page.text, /\/policy\.js/);
  const script = await browser.get("/policy.js").expect(200);
  assert.match(script.text, /fetch\("\/policies\.json"/);

  const policies = await browser.get("/policies.json").expect(200);
  for (const policyId of ["privacy", "terms", "refund"]) {
    const policy = policies.body.policies[policyId];
    assert.ok(policy);
    assert.ok(policy.title.en);
    assert.ok(policy.title.hi);
    assert.ok(policy.sections.length > 0);
  }
});

test("media manifest requires sign-in for PDF, video, and audio assets", async () => {
  await browser.get("/api/media-library").expect(401);
  await browser.head("/media-library/pdfs/Ikigai_Hindi_Summary.pdf").expect(401);
  await browser.head("/media-library/videos/create_a_for_youtube_long.mp4").expect(401);
  await browser.head("/media-library/audio/20261224_221633.mp3").expect(401);

  await browser.post("/api/auth/register").send({
    name: "Media Student",
    email: "media-student@example.com",
    password: "a-strong-password"
  }).expect(201);

  const response = await browser.get("/api/media-library").expect(200);
  assert.equal(response.headers["cache-control"], "private, no-store");
  assert.deepEqual(
    Object.fromEntries(Object.entries(response.body).map(([type, entries]) => [type, entries.length])),
    { videos: 1, audio: 2, pdfs: 4 }
  );
  assert.equal(
    response.body.videos.some((entry) => entry.fileName === "video6156505224161797835.mp4"),
    false
  );

  const mediaTypes = {
    videos: /^video\/mp4/,
    audio: /^audio\/mpeg/,
    pdfs: /^application\/pdf/
  };
  for (const [type, entries] of Object.entries(response.body)) {
    for (const entry of entries) {
      assert.equal(path.basename(entry.src), entry.fileName);
      assert.ok(entry.src.startsWith(`/media-library/${type}/`));
      const asset = await browser.head(entry.src).expect(200);
      assert.match(asset.headers["content-type"], mediaTypes[type]);
      assert.equal(asset.headers["cache-control"], "private, no-store");
      assert.equal(asset.headers["x-content-type-options"], "nosniff");
    }
  }

  const videoChunk = await browser.get(response.body.videos[0].src)
    .set("Range", "bytes=0-0")
    .expect(206);
  assert.match(videoChunk.headers["content-range"], /^bytes 0-0\/\d+$/);
});

test("registration, sign-in state, duplicate accounts, and sign-out work", async () => {
  const registration = await browser.post("/api/auth/register").send({
    name: "Riya Learner",
    email: "RIYA@example.com",
    password: "a-strong-password"
  });
  assert.equal(registration.status, 201);
  assert.equal(registration.body.user.email, "riya@example.com");
  assert.match(registration.headers["set-cookie"][0], /HttpOnly/);
  assert.match(registration.headers["set-cookie"][0], /SameSite=Lax/);

  const currentUser = await browser.get("/api/me");
  assert.equal(currentUser.body.user.name, "Riya Learner");
  assert.deepEqual(currentUser.body.courses, []);

  const duplicate = await browser.post("/api/auth/register").send({
    name: "Riya Learner",
    email: "riya@example.com",
    password: "a-strong-password"
  });
  assert.equal(duplicate.status, 409);

  await browser.post("/api/auth/logout").expect(200);
  assert.equal((await browser.get("/api/me")).body.user, null);
  await browser.post("/api/auth/login").send({
    email: "riya@example.com",
    password: "a-strong-password"
  }).expect(200);
  assert.equal((await browser.get("/api/me")).body.user.email, "riya@example.com");
});

test("doubt session requires sign-in and enforces student and admin access", async () => {
  await browser.get("/api/doubts").expect(401);
  await browser.post("/api/doubts").send({
    topic: "Math",
    question: "How do I solve this equation?"
  }).expect(401);

  const owner = await browser.post("/api/auth/register").send({
    name: "Asha Student",
    email: "asha@example.com",
    password: "a-strong-password",
    role: "admin"
  }).expect(201);
  assert.equal(owner.body.user.role, "student");
  const imageDataUrl = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jkWQAAAAASUVORK5CYII=";
  const ownerDoubt = await browser.post("/api/doubts").send({
    topic: "Algebra",
    question: "How do I solve this algebra equation?",
    imageDataUrl
  }).expect(201);
  const ownerDoubtId = ownerDoubt.body.id;
  await request(app).get(`/api/doubts/${ownerDoubtId}/image`).expect(401);
  assert.equal((await browser.get(`/api/doubts/${ownerDoubtId}/image`).expect(200)).headers["content-type"], "image/png");

  const otherStudent = request.agent(app);
  const otherRegistration = await otherStudent.post("/api/auth/register").send({
    name: "Ravi Student",
    email: "ravi@example.com",
    password: "a-strong-password"
  }).expect(201);
  const otherDoubt = await otherStudent.post("/api/doubts").send({
    topic: "Physics",
    question: "Why does this object accelerate?"
  }).expect(201);

  assert.equal((await browser.get("/api/doubts").expect(200)).body.doubts.length, 1);
  assert.equal((await otherStudent.get("/api/doubts").expect(200)).body.doubts.length, 1);
  await otherStudent.get(`/api/doubts/${ownerDoubtId}/image`).expect(404);
  await otherStudent.post(`/api/doubts/${ownerDoubtId}/replies`).send({ message: "Not allowed" }).expect(403);
  await otherStudent.patch(`/api/doubts/${ownerDoubtId}`).send({ status: "answered" }).expect(403);

  const admin = request.agent(app);
  const adminRegistration = await admin.post("/api/auth/register").send({
    name: "PCStudio Admin",
    email: "admin@example.com",
    password: "a-strong-password"
  }).expect(201);
  app.locals.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(adminRegistration.body.user.id);
  assert.equal((await admin.get("/api/me").expect(200)).body.user.role, "admin");
  const adminBoard = await admin.get("/api/doubts").expect(200);
  assert.equal(adminBoard.body.doubts.length, 2);
  const listedOwnerDoubt = adminBoard.body.doubts.find((doubt) => doubt.id === ownerDoubtId);
  assert.equal(listedOwnerDoubt.authorName, "Asha Student");
  assert.equal(listedOwnerDoubt.imageUrl, `/api/doubts/${ownerDoubtId}/image`);
  assert.equal("image_data" in listedOwnerDoubt, false);
  const privateImage = await admin.get(`/api/doubts/${ownerDoubtId}/image`).expect(200);
  assert.equal(privateImage.headers["content-type"], "image/png");

  await admin.patch(`/api/doubts/${ownerDoubtId}`).send({ status: "answered" }).expect(409);
  await admin.post(`/api/doubts/${ownerDoubtId}/replies`).send({
    message: "First isolate the variable, then check your result by substitution."
  }).expect(201);
  const answered = (await admin.get("/api/doubts").expect(200)).body.doubts
    .find((doubt) => doubt.id === ownerDoubtId);
  assert.equal(answered.status, "answered");
  assert.equal(answered.replies.length, 1);
  assert.equal(answered.replies[0].isOfficial, true);

  await admin.patch(`/api/doubts/${ownerDoubtId}`).send({ status: "pending" }).expect(200);
  assert.equal(
    (await otherStudent.get("/api/doubts").expect(200)).body.doubts.some((doubt) => doubt.id === ownerDoubtId),
    false
  );
  await admin.patch(`/api/doubts/${ownerDoubtId}`).send({ status: "answered" }).expect(200);
  const sharedBoard = await otherStudent.get("/api/doubts").expect(200);
  assert.ok(sharedBoard.body.doubts.some((doubt) => doubt.id === ownerDoubtId));
  assert.ok(sharedBoard.body.doubts.some((doubt) => doubt.id === otherDoubt.body.id));
  assert.equal(
    sharedBoard.body.doubts.find((doubt) => doubt.id === ownerDoubtId).authorName,
    null
  );
  const sharedImage = await otherStudent.get(`/api/doubts/${ownerDoubtId}/image`).expect(200);
  assert.equal(sharedImage.headers["content-type"], "image/png");
  assert.equal(sharedImage.headers["cache-control"], "private, no-store");
  assert.equal(sharedImage.headers["x-content-type-options"], "nosniff");
});

test("doubt submission validates text and image data", async () => {
  await browser.post("/api/auth/register").send({
    name: "Doubt Learner",
    email: "doubt@example.com",
    password: "a-strong-password"
  }).expect(201);
  await browser.post("/api/doubts").send({
    topic: "x",
    question: "This question is long enough."
  }).expect(400);
  await browser.post("/api/doubts").send({
    topic: "Science",
    question: "This question is long enough.",
    imageDataUrl: "data:image/svg+xml;base64,PHN2Zy8+"
  }).expect(400);

  const oversizedImage = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(1024 * 1024)
  ]).toString("base64");
  await browser.post("/api/doubts").send({
    topic: "Science",
    question: "This question is long enough.",
    imageDataUrl: `data:image/png;base64,${oversizedImage}`
  }).expect(400);
});

test("existing databases migrate users to the default student role", async () => {
  const legacyPath = path.join(temporaryDirectory, "legacy.sqlite");
  const legacyDb = new Database(legacyPath);
  legacyDb.exec(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  legacyDb.close();

  const migratedApp = createApp({ dbPath: legacyPath });
  try {
    const migratedBrowser = request.agent(migratedApp);
    const registration = await migratedBrowser.post("/api/auth/register").send({
      name: "New Student",
      email: "new-student@example.com",
      password: "a-strong-password"
    }).expect(201);
    assert.equal(registration.body.user.role, "student");
    assert.equal(
      migratedApp.locals.db.prepare("SELECT role FROM users WHERE id = ?").get(registration.body.user.id).role,
      "student"
    );
  } finally {
    migratedApp.locals.close();
  }
});

test("lesson access requires enrollment and completed lessons persist", async () => {
  await browser.get("/api/courses/web-design/lessons").expect(401);
  const registration = await browser.post("/api/auth/register").send({
    name: "Asha Student",
    email: "asha@example.com",
    password: "a-strong-password"
  }).expect(201);
  await browser.get("/api/courses/web-design/lessons").expect(403);

  app.locals.db.prepare(`
    INSERT INTO enrollments (user_id, course_id, payment_id, enrolled_at)
    VALUES (?, 'web-design', 'test-payment', ?)
  `).run(registration.body.user.id, new Date().toISOString());

  const lessons = await browser.get("/api/courses/web-design/lessons").expect(200);
  assert.equal(lessons.body.lessons.length, 3);
  assert.equal(lessons.body.lessons[0].completed, false);

  const progress = await browser.post("/api/lessons/web-design-01/complete").expect(200);
  assert.deepEqual(progress.body, { completed: true, completedLessons: 1, totalLessons: 3 });
  const myCourses = await browser.get("/api/me").expect(200);
  assert.equal(myCourses.body.courses[0].completedLessons, 1);
});

test("Razorpay order creation, signature verification, and enrollment work end to end", async () => {
  process.env.RAZORPAY_KEY_ID = "rzp_test_example";
  process.env.RAZORPAY_KEY_SECRET = "test_secret";
  const fakeRazorpay = {
    orders: {
      create: async (order) => ({
        id: "order_test_123",
        amount: order.amount,
        currency: order.currency
      })
    },
    payments: {
      fetch: async (paymentId) => ({
        id: paymentId,
        order_id: "order_test_123",
        status: "captured",
        amount: 62900,
        currency: "INR"
      })
    }
  };
  app.locals.close();
  app = createApp({
    dbPath: path.join(temporaryDirectory, "test.sqlite"),
    razorpay: fakeRazorpay
  });
  browser = request.agent(app);
  const paymentRegistration = await browser.post("/api/auth/register").send({
    name: "Payment Learner",
    email: "payment@example.com",
    password: "a-strong-password"
  }).expect(201);

  const order = await browser.post("/api/payments/order").send({ courseId: "digital-marketing" }).expect(201);
  assert.equal(order.body.amount, 62900);
  assert.equal(order.body.orderId, "order_test_123");
  assert.equal(order.body.keyId, "rzp_test_example");

  const paymentId = "pay_test_456";
  const signature = crypto.createHmac("sha256", "test_secret")
    .update(`${order.body.orderId}|${paymentId}`)
    .digest("hex");
  await browser.post("/api/payments/verify").send({
    razorpay_order_id: order.body.orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: "0".repeat(64)
  }).expect(400);

  const verified = await browser.post("/api/payments/verify").send({
    razorpay_order_id: order.body.orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature
  }).expect(200);
  assert.deepEqual(verified.body, { ok: true, courseId: "digital-marketing" });
  await browser.get("/api/courses/digital-marketing/lessons").expect(200);

  const duplicateOrder = await browser.post("/api/payments/order").send({ courseId: "digital-marketing" });
  assert.equal(duplicateOrder.status, 409);

  const expiresYesterday = new Date();
  expiresYesterday.setUTCDate(expiresYesterday.getUTCDate() - 1);
  app.locals.db.prepare("UPDATE enrollments SET expires_at = ? WHERE user_id = ? AND course_id = ?")
    .run(expiresYesterday.toISOString(), paymentRegistration.body.user.id, "digital-marketing");
  await browser.get("/api/courses/digital-marketing/lessons").expect(403);
  assert.deepEqual((await browser.get("/api/me").expect(200)).body.courses, []);
});

test("checkout reports missing Razorpay configuration instead of granting access", async () => {
  await browser.post("/api/auth/register").send({
    name: "Checkout Learner",
    email: "checkout@example.com",
    password: "a-strong-password"
  }).expect(201);

  const unavailable = await browser.post("/api/payments/order").send({ courseId: "python" });
  assert.equal(unavailable.status, 503);
  assert.match(unavailable.body.error, /Razorpay test keys/);
  await browser.get("/api/courses/python/lessons").expect(403);
});

test("signed Razorpay capture webhooks enroll the matching learner", async () => {
  process.env.RAZORPAY_KEY_ID = "rzp_test_example";
  process.env.RAZORPAY_KEY_SECRET = "test_secret";
  process.env.RAZORPAY_WEBHOOK_SECRET = "webhook_secret";
  const fakeRazorpay = {
    orders: {
      create: async (order) => ({ id: "order_webhook_789", amount: order.amount, currency: order.currency })
    }
  };
  app.locals.close();
  app = createApp({
    dbPath: path.join(temporaryDirectory, "test.sqlite"),
    razorpay: fakeRazorpay
  });
  browser = request.agent(app);
  await browser.post("/api/auth/register").send({
    name: "Webhook Learner",
    email: "webhook@example.com",
    password: "a-strong-password"
  }).expect(201);
  await browser.post("/api/payments/order").send({ courseId: "python" }).expect(201);

  const body = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: "pay_webhook_789",
          order_id: "order_webhook_789",
          amount: 109900,
          currency: "INR"
        }
      }
    }
  });
  const signature = crypto.createHmac("sha256", "webhook_secret").update(body).digest("hex");
  await browser.post("/api/payments/webhook")
    .set("Content-Type", "application/json")
    .set("x-razorpay-signature", signature)
    .send(body)
    .expect(204);
  await browser.get("/api/courses/python/lessons").expect(200);

  await browser.post("/api/payments/webhook")
    .set("Content-Type", "application/json")
    .set("x-razorpay-signature", "bad-signature")
    .send(body)
    .expect(400);
});

test("voice note playlist requires sign-in, enforces admin upload/delete, and supports range streaming", async () => {
  await browser.get("/api/voice-notes").expect(401);
  await browser.get("/api/voice-notes/1/audio").expect(401);
  await browser.post("/api/voice-notes")
    .set("Content-Type", "audio/wav")
    .set("X-Voice-Note-Title", encodeURIComponent("Unauth note"))
    .set("X-Voice-Note-Filename", encodeURIComponent("note.wav"))
    .send(Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt "))
    .expect(401);

  const student = request.agent(app);
  await student.post("/api/auth/register").send({
    name: "Listener Student",
    email: "listener@example.com",
    password: "a-strong-password"
  }).expect(201);

  const initialList = await student.get("/api/voice-notes").expect(200);
  assert.equal(initialList.headers["cache-control"], "private, no-store");
  assert.equal(initialList.body.voiceNotes.length, 2);
  assert.ok(initialList.body.voiceNotes.every((note) => note.audioUrl === `/api/voice-notes/${note.id}/audio`));
  assert.equal("storage_key" in initialList.body.voiceNotes[0], false);

  const seedId = initialList.body.voiceNotes[0].id;
  const seedRange = await student.get(`/api/voice-notes/${seedId}/audio`)
    .set("Range", "bytes=0-15")
    .expect(206);
  assert.match(seedRange.headers["content-range"], /^bytes 0-15\/\d+$/);
  assert.equal(seedRange.headers["cache-control"], "private, no-store");
  assert.equal(seedRange.headers["x-content-type-options"], "nosniff");

  const validWav = Buffer.concat([
    Buffer.from("RIFF"),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from("WAVEfmt "),
    Buffer.alloc(24)
  ]);

  await student.post("/api/voice-notes")
    .set("Content-Type", "audio/wav")
    .set("X-Voice-Note-Title", encodeURIComponent("Blocked note"))
    .set("X-Voice-Note-Filename", encodeURIComponent("blocked.wav"))
    .send(validWav)
    .expect(403);
  await student.delete(`/api/voice-notes/${seedId}`).expect(403);

  const admin = request.agent(app);
  const adminReg = await admin.post("/api/auth/register").send({
    name: "Voice Admin",
    email: "voice-admin@example.com",
    password: "a-strong-password"
  }).expect(201);
  app.locals.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(adminReg.body.user.id);

  // Reject fake/SVG audio upload
  await admin.post("/api/voice-notes")
    .set("Content-Type", "audio/mpeg")
    .set("X-Voice-Note-Title", encodeURIComponent("Fake audio"))
    .set("X-Voice-Note-Filename", encodeURIComponent("fake.mp3"))
    .send(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))
    .expect(400);

  // Valid upload with Hindi title
  const upload = await admin.post("/api/voice-notes")
    .set("Content-Type", "audio/wav")
    .set("X-Voice-Note-Title", encodeURIComponent("सुबह का वॉइस नोट"))
    .set("X-Voice-Note-Category", encodeURIComponent("Voice Notes"))
    .set("X-Voice-Note-Description", encodeURIComponent("Daily reminder"))
    .set("X-Voice-Note-Date", encodeURIComponent("2026-12-26"))
    .set("X-Voice-Note-Filename", encodeURIComponent("morning-note.wav"))
    .send(validWav)
    .expect(201);

  const newId = upload.body.voiceNote.id;
  assert.equal(upload.body.voiceNote.title, "सुबह का वॉइस नोट");
  assert.equal(upload.body.voiceNote.category, "Voice Notes");
  assert.equal(upload.body.voiceNote.isSeed, false);

  const afterUpload = await student.get("/api/voice-notes").expect(200);
  assert.equal(afterUpload.body.voiceNotes.length, 3);
  assert.equal(afterUpload.body.voiceNotes[0].id, newId);

  const streamNew = await student.get(`/api/voice-notes/${newId}/audio`)
    .set("Range", "bytes=0-3")
    .expect(206);
  assert.equal(streamNew.headers["content-range"], `bytes 0-3/${validWav.length}`);

  await admin.delete(`/api/voice-notes/${newId}`).expect(200);
  const afterDelete = await student.get("/api/voice-notes").expect(200);
  assert.equal(afterDelete.body.voiceNotes.length, 2);
});

test("video playlist requires sign-in, seeds creator video, enforces admin upload/delete, and supports range streaming", async () => {
  await browser.get("/api/video-playlist").expect(401);
  await browser.get("/api/video-playlist/1/video").expect(401);

  const validMp4 = Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x18]),
    Buffer.from("ftypisom"),
    Buffer.from([0x00, 0x00, 0x02, 0x00]),
    Buffer.from("isomiso2mp41"),
    Buffer.alloc(32)
  ]);

  await browser.post("/api/video-playlist")
    .set("Content-Type", "video/mp4")
    .set("X-Video-Title", encodeURIComponent("Unauth video"))
    .set("X-Video-Filename", encodeURIComponent("unauth.mp4"))
    .send(validMp4)
    .expect(401);

  const student = request.agent(app);
  await student.post("/api/auth/register").send({
    name: "Viewer Student",
    email: "viewer@example.com",
    password: "a-strong-password"
  }).expect(201);

  const initialList = await student.get("/api/video-playlist").expect(200);
  assert.equal(initialList.headers["cache-control"], "private, no-store");
  assert.equal(initialList.body.videos.length, 1);
  assert.equal(initialList.body.videos[0].fileName, "create_a_for_youtube_long.mp4");
  assert.equal(initialList.body.videos[0].isSeed, true);
  assert.equal("storage_key" in initialList.body.videos[0], false);

  const seedId = initialList.body.videos[0].id;
  const seedRange = await student.get(`/api/video-playlist/${seedId}/video`)
    .set("Range", "bytes=0-15")
    .expect(206);
  assert.match(seedRange.headers["content-range"], /^bytes 0-15\/\d+$/);
  assert.equal(seedRange.headers["cache-control"], "private, no-store");
  assert.equal(seedRange.headers["x-content-type-options"], "nosniff");

  await student.post("/api/video-playlist")
    .set("Content-Type", "video/mp4")
    .set("X-Video-Title", encodeURIComponent("Blocked video"))
    .set("X-Video-Filename", encodeURIComponent("blocked.mp4"))
    .send(validMp4)
    .expect(403);
  await student.delete(`/api/video-playlist/${seedId}`).expect(403);

  const admin = request.agent(app);
  const adminReg = await admin.post("/api/auth/register").send({
    name: "Video Admin",
    email: "video-admin@example.com",
    password: "a-strong-password"
  }).expect(201);
  app.locals.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(adminReg.body.user.id);

  // Reject fake/HTML video upload
  await admin.post("/api/video-playlist")
    .set("Content-Type", "video/mp4")
    .set("X-Video-Title", encodeURIComponent("Fake video"))
    .set("X-Video-Filename", encodeURIComponent("fake.mp4"))
    .send(Buffer.from("<html><body>not a video</body></html>"))
    .expect(400);

  // Valid upload with Hindi title
  const upload = await admin.post("/api/video-playlist")
    .set("Content-Type", "video/mp4")
    .set("X-Video-Title", encodeURIComponent("आज का पर्सनल वीडियो"))
    .set("X-Video-Category", encodeURIComponent("Personal Videos"))
    .set("X-Video-Description", encodeURIComponent("Daily vlog"))
    .set("X-Video-Date", encodeURIComponent("2026-12-26"))
    .set("X-Video-Filename", encodeURIComponent("daily-update.mp4"))
    .send(validMp4)
    .expect(201);

  const newId = upload.body.video.id;
  assert.equal(upload.body.video.title, "आज का पर्सनल वीडियो");
  assert.equal(upload.body.video.category, "Personal Videos");
  assert.equal(upload.body.video.isSeed, false);

  const afterUpload = await student.get("/api/video-playlist").expect(200);
  assert.equal(afterUpload.body.videos.length, 2);
  assert.equal(afterUpload.body.videos[0].id, newId);

  const streamNew = await student.get(`/api/video-playlist/${newId}/video`)
    .set("Range", "bytes=0-3")
    .expect(206);
  assert.equal(streamNew.headers["content-range"], `bytes 0-3/${validMp4.length}`);

  await admin.delete(`/api/video-playlist/${newId}`).expect(200);
  const afterDelete = await student.get("/api/video-playlist").expect(200);
  assert.equal(afterDelete.body.videos.length, 1);
});

test("admin course access consent restricts enrolled and new students until approved", async () => {
  await browser.get("/api/admin/users").expect(401);
  await browser.patch("/api/admin/settings/course-consent").send({ requireCourseConsent: true }).expect(401);

  const student = request.agent(app);
  const studentReg = await student.post("/api/auth/register").send({
    name: "Consent Student",
    email: "consent-student@example.com",
    password: "a-strong-password"
  }).expect(201);
  assert.equal(studentReg.body.user.courseAccess, "approved");

  app.locals.db.prepare(`
    INSERT INTO enrollments (user_id, course_id, payment_id, enrolled_at)
    VALUES (?, 'web-design', 'consent-pay', ?)
  `).run(studentReg.body.user.id, new Date().toISOString());

  await student.get("/api/courses/web-design/lessons").expect(200);
  await student.get("/api/admin/users").expect(403);
  await student.patch(`/api/admin/users/${studentReg.body.user.id}/course-access`).send({ courseAccess: "blocked" }).expect(403);

  const admin = request.agent(app);
  const adminReg = await admin.post("/api/auth/register").send({
    name: "Access Admin",
    email: "access-admin@example.com",
    password: "a-strong-password"
  }).expect(201);
  app.locals.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(adminReg.body.user.id);

  // Admin cannot restrict an admin account
  await admin.patch(`/api/admin/users/${adminReg.body.user.id}/course-access`).send({ courseAccess: "blocked" }).expect(400);

  // Blocking a specific student immediately blocks lessons, progress, and orders
  await admin.patch(`/api/admin/users/${studentReg.body.user.id}/course-access`).send({ courseAccess: "blocked" }).expect(200);
  await student.get("/api/courses/web-design/lessons").expect(403);
  await student.post("/api/lessons/web-design-01/complete").expect(403);
  await student.post("/api/payments/order").send({ courseId: "python" }).expect(403);

  // Enable approval mode for new sign-ups
  await admin.patch("/api/admin/settings/course-consent").send({ requireCourseConsent: true }).expect(200);
  const newStudent = request.agent(app);
  const newReg = await newStudent.post("/api/auth/register").send({
    name: "New Waiting Student",
    email: "waiting@example.com",
    password: "a-strong-password"
  }).expect(201);
  assert.equal(newReg.body.user.courseAccess, "pending");
  await newStudent.post("/api/payments/order").send({ courseId: "python" }).expect(403);

  // Approving restores access
  await admin.patch(`/api/admin/users/${studentReg.body.user.id}/course-access`).send({ courseAccess: "approved" }).expect(200);
  await student.get("/api/courses/web-design/lessons").expect(200);
  const userList = await admin.get("/api/admin/users").expect(200);
  assert.equal(userList.body.requireCourseConsent, true);
  assert.ok(userList.body.users.every((user) => !("password_hash" in user)));
});

test("admin password reset and signed-in change password work securely", async () => {
  const student = request.agent(app);
  const reg = await student.post("/api/auth/register").send({
    name: "Reset Student",
    email: "reset-student@example.com",
    password: "original-password-1"
  }).expect(201);

  await request(app).patch(`/api/admin/users/${reg.body.user.id}/password`).send({ newPassword: "new-password-2" }).expect(401);
  await student.patch(`/api/admin/users/${reg.body.user.id}/password`).send({ newPassword: "new-password-2" }).expect(403);

  const admin = request.agent(app);
  const adminReg = await admin.post("/api/auth/register").send({
    name: "Reset Admin",
    email: "reset-admin@example.com",
    password: "admin-password-1"
  }).expect(201);
  app.locals.db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(adminReg.body.user.id);

  await admin.patch(`/api/admin/users/${reg.body.user.id}/password`).send({ newPassword: "short" }).expect(400);
  await admin.patch(`/api/admin/users/${reg.body.user.id}/password`).send({ newPassword: "temp-password-2" }).expect(200);

  // Old session was revoked and old password fails
  assert.equal((await student.get("/api/me").expect(200)).body.user, null);
  await student.post("/api/auth/login").send({ email: "reset-student@example.com", password: "original-password-1" }).expect(401);
  await student.post("/api/auth/login").send({ email: "reset-student@example.com", password: "temp-password-2" }).expect(200);

  // Self-service password change
  await student.post("/api/auth/change-password").send({
    currentPassword: "wrong-password",
    newPassword: "final-password-3"
  }).expect(401);
  await student.post("/api/auth/change-password").send({
    currentPassword: "temp-password-2",
    newPassword: "final-password-3"
  }).expect(200);
  await student.post("/api/auth/logout").expect(200);
  await student.post("/api/auth/login").send({ email: "reset-student@example.com", password: "final-password-3" }).expect(200);
});
