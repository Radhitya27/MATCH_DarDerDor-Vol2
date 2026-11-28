import { supabaseAdmin, supabaseAuthConfigured } from "./supabase-auth";
import { randomBytes } from "node:crypto";
import { canSendEmail, matchAppOrigin, sendMatchEmail } from "./email";
import { getStudentDatabase, hashPassword, hashToken, hasStudentDatabase, provisionStudent, usesSupabase, writeTransaction } from "./student-db";

type Purpose = "register" | "reset";
const itbEmail = /^[^\s@]+@(?:[a-z0-9-]+\.)*itb\.ac\.id$/;

export function canCompleteAccountLink(): boolean {
  return hasStudentDatabase() && (!usesSupabase() || supabaseAuthConfigured());
}

export function hasEmailAccounts(): boolean {
  return canCompleteAccountLink() && canSendEmail() && Boolean(matchAppOrigin());
}

export async function emailAccountLink(emailInput: unknown, purpose: Purpose): Promise<void> {
  const origin = matchAppOrigin();
  if (!hasEmailAccounts() || !origin || typeof emailInput !== "string") throw new Error("Account email service is unavailable.");
  const email = emailInput.trim().toLowerCase();
  if (email.length > 254 || !(purpose === "register" ? itbEmail : /^[^\s@]+@[^\s@]+\.[^\s@]+$/).test(email)) return;
  const db = getStudentDatabase();
  const existing = await db.prepare("SELECT 1 FROM students WHERE email = ?").get(email);
  if (purpose === "register" ? existing : !existing) return;
  const now = Math.floor(Date.now() / 1000);
  const token = randomBytes(32).toString("base64url");
  const hashed = hashToken(token);
  const insert = await db.prepare(`
    INSERT INTO email_tokens
    SELECT ?, ?, ?, ?, ?
    WHERE NOT EXISTS (SELECT 1 FROM email_tokens WHERE email = ? AND purpose = ? AND created_at > ?)
  `).run(hashed, email, purpose, now, now + 30 * 60, email, purpose, now - 120);
  if (!insert.changes) return;
  await db.prepare("DELETE FROM email_tokens WHERE expires_at <= ?").run(now);
  const path = purpose === "register" ? "verify-email" : "reset-password";
  try {
    await sendMatchEmail(email, purpose === "register" ? "Create your MATCH account" : "Reset your MATCH password",
      `Open this link within 30 minutes to choose your MATCH password:\n${origin}/${path}#token=${token}\n\nIgnore this message if you did not request it.`, `match-${hashed}`);
  } catch (error) {
    await db.prepare("DELETE FROM email_tokens WHERE token_hash = ?").run(hashed);
    throw error;
  }
}

export async function applyEmailAccountLink(token: unknown, password: unknown, purpose: Purpose): Promise<boolean> {
  if (!canCompleteAccountLink() || typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)
    || typeof password !== "string" || password.length < 8 || password.length > 256) return false;
  const db = getStudentDatabase();
  const hashed = hashToken(token);
  const now = Math.floor(Date.now() / 1000);
  if (purpose === "register") {
    const link = await db.prepare(`
      DELETE FROM email_tokens WHERE token_hash = ? AND purpose = 'register' AND expires_at > ? RETURNING email
    `).get(hashed, now);
    if (typeof link?.email !== "string") return false;
    try {
      await provisionStudent(link.email, password);
    } catch (error) {
      if (await db.prepare("SELECT 1 FROM students WHERE email = ?").get(link.email)) return false;
      throw error;
    }
    await db.prepare("DELETE FROM email_tokens WHERE email = ? AND purpose = 'register'").run(link.email);
    return true;
  }

  return writeTransaction(async (db) => {
    const query = "SELECT email FROM email_tokens WHERE token_hash = ? AND purpose = 'reset' AND expires_at > ?";
    const link = await db.prepare(usesSupabase() ? `${query} FOR UPDATE` : query).get(hashed, now);
    if (typeof link?.email !== "string") {
      return false;
    }
    if (usesSupabase()) {
      const student = await db.prepare("SELECT auth_user_id FROM students WHERE email = ?").get(link.email);
      if (typeof student?.auth_user_id !== "string") return false;
      const { error } = await supabaseAdmin().admin.updateUserById(student.auth_user_id, { password });
      if (error) return false;
    } else {
      const salt = randomBytes(16).toString("hex");
      await db.prepare("UPDATE students SET salt = ?, password_hash = ?, attempts = 0 WHERE email = ?").run(salt, hashPassword(password, salt).toString("hex"), link.email);
    }
    await db.prepare("DELETE FROM student_sessions WHERE student_id = (SELECT id FROM students WHERE email = ?)").run(link.email);
    await db.prepare("DELETE FROM email_tokens WHERE email = ? AND purpose = 'reset'").run(link.email);
    return true;
  });
}
