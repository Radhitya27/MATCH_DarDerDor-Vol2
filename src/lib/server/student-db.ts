import { supabaseRootCertificate } from "./supabase-ca.ts";
import { supabaseAdmin, verifySupabasePassword } from "./supabase-auth.ts";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { Pool } from "pg";
import type { PoolClient } from "pg";
import { rootCertificates } from "node:tls";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import type { Client, ResultSet, Transaction } from "@libsql/client";

const schema = `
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
    CREATE TABLE IF NOT EXISTS email_tokens (
      token_hash TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      purpose TEXT NOT NULL CHECK(purpose IN ('register', 'reset')),
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS email_tokens_recipient ON email_tokens(email, purpose);
    CREATE TABLE IF NOT EXISTS delivered_reminders (
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL,
      deadline TEXT NOT NULL,
      offset_days INTEGER NOT NULL,
      PRIMARY KEY(student_id, opportunity_id, deadline, offset_days)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS student_planning (
      student_id INTEGER PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
      planning_json TEXT NOT NULL CHECK(json_valid(planning_json))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS contributor_accounts (
      student_id INTEGER PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
      admin INTEGER NOT NULL DEFAULT 0 CHECK(admin IN (0, 1))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS contributor_requests (
      email TEXT PRIMARY KEY,
      organization TEXT NOT NULL,
      affiliation TEXT NOT NULL,
      proof TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS listing_posters (
      id TEXT PRIMARY KEY,
      mime TEXT NOT NULL,
      content BLOB NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS catalogue (
      id TEXT PRIMARY KEY,
      owner_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
      published_data TEXT CHECK(published_data IS NULL OR json_valid(published_data)),
      data TEXT NOT NULL CHECK(json_valid(data)),
      status TEXT NOT NULL CHECK(status IN ('draft', 'pending', 'published'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS requirement_reports (
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      resolved INTEGER NOT NULL DEFAULT 0 CHECK(resolved IN (0, 1)),
      PRIMARY KEY(student_id, opportunity_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS teammate_interests (
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL,
      PRIMARY KEY(student_id, opportunity_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS teammate_requests (
      sender_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      recipient_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      opportunity_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted', 'declined')),
      PRIMARY KEY(sender_id, recipient_id, opportunity_id),
      CHECK(sender_id != recipient_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS student_sessions (
      token_hash TEXT PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    ) STRICT;
`;

let initialization: Promise<Client> | undefined;
export const sessionDuration = 60 * 60 * 24 * 7;
export const sessionCookie = "match_student_session";

function postgresUrl(): string | undefined {
  return process.env.MATCH_DATABASE_URL || process.env.POSTGRES_URL;
}

export function hasStudentDatabase(): boolean {
  return Boolean(postgresUrl() || process.env.MATCH_DB_PATH) && !process.env.NEXT_PUBLIC_API_BASE_URL;
}

function connect(): Promise<Client> {
  initialization ??= (async () => {
    const { MATCH_DB_PATH } = process.env;
    if (!MATCH_DB_PATH) throw new Error("Set MATCH_DATABASE_URL, POSTGRES_URL, or MATCH_DB_PATH.");
    const client = createClient({ url: pathToFileURL(MATCH_DB_PATH).href });
    try {
      await client.execute("PRAGMA busy_timeout = 5000");
      await client.executeMultiple(schema);
      return client;
    } catch (error) {
      client.close();
      throw error;
    }
  })().catch((error) => {
    initialization = undefined;
    throw error;
  });
  return initialization;
}

type DatabaseValue = Exclude<import("@libsql/client").InValue, undefined>;
type DatabaseResult = Pick<ResultSet, "rows" | "rowsAffected">;

function statements(execute: (statement: { sql: string; args: DatabaseValue[] }) => Promise<DatabaseResult>) {
  return {
    prepare(sql: string) {
      return {
        async get(...args: DatabaseValue[]) {
          return (await execute({ sql, args })).rows[0];
        },
        async all(...args: DatabaseValue[]) {
          return (await execute({ sql, args })).rows;
        },
        async run(...args: DatabaseValue[]) {
          const result = await execute({ sql, args });
          return { changes: result.rowsAffected };
        },
      };
    },
  };
}

export type MatchDatabase = ReturnType<typeof statements>;

export function usesSupabase(): boolean {
  return Boolean(postgresUrl());
}

let pgPool: Pool | undefined;

function postgres(): Pool {
  if (pgPool) return pgPool;
  const connectionString = postgresUrl();
  if (!connectionString) throw new Error("Configure the PostgreSQL connection.");
  const url = new URL(connectionString);
  const supabaseHost = url.hostname.endsWith(".pooler.supabase.com") || url.hostname.endsWith(".supabase.co");
  if (supabaseHost) {
    // pg lets URI TLS options override the explicit SSL configuration.
    for (const option of ["ssl", "sslmode", "sslrootcert", "sslcert", "sslkey", "uselibpqcompat"]) {
      url.searchParams.delete(option);
    }
  }
  pgPool = new Pool({
    connectionString: supabaseHost ? url.href : connectionString,
    ssl: supabaseHost ? { ca: [...rootCertificates, supabaseRootCertificate], rejectUnauthorized: true } : undefined,
    max: 2, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000, allowExitOnIdle: true,
  });
  return pgPool;
}

function postgresStatements(client: Pool | PoolClient): MatchDatabase {
  return statements(async ({ sql, args }) => {
    let index = 0;
    const statement = sql.replace(/\?/g, () => `$${++index}`);
    const result = await client.query(statement, args);
    return { rows: result.rows, rowsAffected: result.rowCount ?? 0 };
  });
}

export function getStudentDatabase(): MatchDatabase {
  return usesSupabase() ? postgresStatements(postgres()) : statements(async (statement) => (await connect()).execute(statement));
}

export async function writeTransaction<T>(callback: (db: MatchDatabase) => Promise<T>): Promise<T> {
  if (usesSupabase()) {
    const client = await postgres().connect();
    try {
      await client.query("BEGIN");
      const result = await callback(postgresStatements(client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  const client = await connect();
  const transaction: Transaction = await client.transaction("write");
  try {
    const result = await callback(statements((statement) => transaction.execute(statement)));
    await transaction.commit();
    return result;
  } finally {
    transaction.close();
  }
}

export function hashPassword(password: string, salt: string): Buffer {
  return scryptSync(password, salt, 64);
}

export async function provisionStudent(email: string, password: string, role: "student" | "contributor" | "admin" = "student"): Promise<void> {
  const salt = randomBytes(16).toString("hex");
  let authUserId: string | null = null;
  try {
    await writeTransaction(async (db) => {
      if (role === "contributor" && !await db.prepare("SELECT 1 FROM contributor_requests WHERE email = ? AND status = 'approved'").get(email)) {
        throw new Error("The contributor request must be approved before provisioning.");
      }
      if (usesSupabase()) {
        const existing = await db.prepare("SELECT id FROM students WHERE email = ?").get(email);
        if (existing) throw new Error("This email already has a MATCH account.");
        const { data, error } = await supabaseAdmin().admin.createUser({ email, password, email_confirm: true });
        if (error || !data.user) throw new Error("Supabase could not create the account.");
        authUserId = data.user.id;
      }
      const row = authUserId
        ? await db.prepare("INSERT INTO students (email, salt, password_hash, auth_user_id) VALUES (?, '', '', ?) RETURNING id").get(email, authUserId)
        : await db.prepare("INSERT INTO students (email, salt, password_hash) VALUES (?, ?, ?) RETURNING id").get(email, salt, hashPassword(password, salt).toString("hex"));
      if (typeof row?.id !== "number") throw new Error("Account creation did not return a student ID.");
      if (role !== "student") await db.prepare("INSERT INTO contributor_accounts VALUES (?, ?)").run(row.id, role === "admin" ? 1 : 0);
    });
  } catch (error) {
    if (authUserId) {
      const compensation = await supabaseAdmin().admin.deleteUser(authUserId);
      if (compensation.error) console.error("Could not remove an incomplete Supabase account.");
    }
    throw error;
  }
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createStudentSession(email: string, password: string): Promise<string | null> {
  const db = getStudentDatabase();
  const now = Math.floor(Date.now() / 1000);
  if (usesSupabase()) {
    const authUserId = await verifySupabasePassword(email, password);
    if (!authUserId) return null;
    const student = await db.prepare("SELECT id FROM students WHERE auth_user_id = ? AND email = ?").get(authUserId, email);
    return typeof student?.id === "number" ? createSessionForId(student.id, now) : null;
  }

  const cutoff = now - 15 * 60;
  const student = await db.prepare(`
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

  await db.prepare("UPDATE students SET attempts = 0 WHERE id = ?").run(student.id);
  return createSessionForId(student.id, now);
}

async function createSessionForId(studentId: number, now: number): Promise<string> {
  const db = getStudentDatabase();
  const token = randomBytes(32).toString("base64url");
  await db.prepare("DELETE FROM student_sessions WHERE expires_at <= ?").run(now);
  await db.prepare("INSERT INTO student_sessions VALUES (?, ?, ?)").run(hashToken(token), studentId, now + sessionDuration);
  return token;
}

export async function findStudentSession(token: string | undefined): Promise<number | null> {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const row = await getStudentDatabase().prepare("SELECT student_id FROM student_sessions WHERE token_hash = ? AND expires_at > ?")
    .get(hashToken(token), Math.floor(Date.now() / 1000));
  return typeof row?.student_id === "number" ? row.student_id : null;
}

export async function revokeStudentSession(token: string): Promise<void> {
  await getStudentDatabase().prepare("DELETE FROM student_sessions WHERE token_hash = ?").run(hashToken(token));
}
