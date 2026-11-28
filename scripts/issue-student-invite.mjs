import { getStudentDatabase, usesSupabase } from "../src/lib/server/student-db.ts";

const { email, tokenHash } = JSON.parse(process.env.MATCH_MANUAL_INVITE ?? "{}");
if (!usesSupabase() || typeof email !== "string" || !/^[^\s@]+@(?:[a-z0-9-]+\.)*itb\.ac\.id$/i.test(email)
  || typeof tokenHash !== "string" || !/^[a-f0-9]{64}$/.test(tokenHash)) {
  throw new Error("Set the production database and a valid manual student invitation.");
}
const recipient = email.toLowerCase();
const db = getStudentDatabase();
if (await db.prepare("SELECT 1 FROM students WHERE email = ?").get(recipient)) {
  throw new Error("This student already has a MATCH account.");
}

const now = Math.floor(Date.now() / 1000);
const issued = await db.prepare(`
  INSERT INTO email_tokens (token_hash, email, purpose, created_at, expires_at)
  VALUES (?, ?, 'register', ?, ?)
  ON CONFLICT (token_hash) DO NOTHING
`).run(tokenHash, recipient, now, now + 60 * 60);

if (!issued.changes) {
  const existing = await db.prepare("SELECT 1 FROM email_tokens WHERE token_hash = ? AND email = ? AND purpose = 'register' AND expires_at > ?")
    .get(tokenHash, recipient, now);
  if (!existing) throw new Error("The invitation could not be issued.");
}

console.log("MATCH student invitation issued.");
