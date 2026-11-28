import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

let database: DatabaseSync | undefined;
export const sessionDuration = 60 * 60 * 24 * 7;
export const sessionCookie = "match_student_session";

export function hasStudentDatabase(): boolean {
  return Boolean(process.env.MATCH_DB_PATH) && !process.env.NEXT_PUBLIC_API_BASE_URL;
}

export function getStudentDatabase(): DatabaseSync {
  if (database) return database;
  const path = process.env.MATCH_DB_PATH;
  if (!path) throw new Error("MATCH_DB_PATH is required.");
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      window_start INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE TABLE IF NOT EXISTS student_profiles (
      student_id INTEGER PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
      profile_json TEXT NOT NULL CHECK(json_valid(profile_json))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS student_sessions (
      token_hash TEXT PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    ) STRICT;
  `);
  database = db;
  return db;
}

function hashPassword(password: string, salt: string): Buffer {
  return scryptSync(password, salt, 64);
}

export function provisionStudent(email: string, password: string): void {
  const salt = randomBytes(16).toString("hex");
  getStudentDatabase().prepare("INSERT INTO students (email, salt, password_hash) VALUES (?, ?, ?)")
    .run(email, salt, hashPassword(password, salt).toString("hex"));
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createStudentSession(email: string, password: string): string | null {
  const db = getStudentDatabase();
  const now = Math.floor(Date.now() / 1000);
  const cutoff = now - 15 * 60;
  const student = db.prepare(`
    UPDATE students
      SET attempts = CASE WHEN window_start <= ? THEN 1 ELSE attempts + 1 END,
          window_start = CASE WHEN window_start <= ? THEN ? ELSE window_start END
      WHERE email = ? AND (window_start <= ? OR attempts < 8)
      RETURNING id, salt, password_hash
  `).get(cutoff, cutoff, now, email, cutoff);
  const salt = typeof student?.salt === "string" ? student.salt : "00000000000000000000000000000000";
  const candidate = hashPassword(password, salt);
  if (typeof student?.id !== "number" || typeof student.password_hash !== "string"
    || !timingSafeEqual(candidate, Buffer.from(student.password_hash, "hex"))) return null;

  const token = randomBytes(32).toString("base64url");
  db.prepare("DELETE FROM student_sessions WHERE expires_at <= ?").run(now);
  db.prepare("INSERT INTO student_sessions VALUES (?, ?, ?)").run(hashToken(token), student.id, now + sessionDuration);
  db.prepare("UPDATE students SET attempts = 0 WHERE id = ?").run(student.id);
  return token;
}

export function findStudentSession(token: string | undefined): number | null {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const row = getStudentDatabase().prepare("SELECT student_id FROM student_sessions WHERE token_hash = ? AND expires_at > ?")
    .get(hashToken(token), Math.floor(Date.now() / 1000));
  return typeof row?.student_id === "number" ? row.student_id : null;
}

export function revokeStudentSession(token: string): void {
  getStudentDatabase().prepare("DELETE FROM student_sessions WHERE token_hash = ?").run(hashToken(token));
}
