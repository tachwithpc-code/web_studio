"use strict";

const { createClient } = require("@supabase/supabase-js");
const { openDatabase } = require("../server");

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("Usage: npm run admin:grant -- <registered-account-email>");
    process.exitCode = 1;
    return;
  }

  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const supabase = createClient(
      process.env.SUPABASE_URL.trim(),
      process.env.SUPABASE_SERVICE_ROLE_KEY.trim(),
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
    const { data, error } = await supabase
      .from("users")
      .update({ role: "admin", course_access: "approved" })
      .eq("email", email)
      .select("email");
    if (error) {
      console.error("Failed to grant admin access in Supabase:", error.message);
      process.exitCode = 1;
      return;
    }
    if (!data || data.length !== 1) {
      console.error(`No registered account found for ${email} in Supabase. Create the account before granting admin access.`);
      process.exitCode = 1;
      return;
    }
    console.log(`Admin access granted to ${email} in Supabase. Sign out and back in to refresh the session.`);
    return;
  }

  const db = openDatabase();
  try {
    const result = db.prepare("UPDATE users SET role = 'admin', course_access = 'approved' WHERE email = ?").run(email);
    if (result.changes !== 1) {
      console.error(`No registered account found for ${email}. Create the account before granting admin access.`);
      process.exitCode = 1;
    } else {
      console.log(`Admin access granted to ${email}. Sign out and back in to refresh the session.`);
    }
  } finally {
    db.close();
  }
}

main();
