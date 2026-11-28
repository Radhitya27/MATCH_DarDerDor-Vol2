import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { spawn } from "node:child_process";

const databasePath = process.env.MATCH_DB_PATH;
if (!databasePath) throw new Error("Set MATCH_DB_PATH to the database file on the persistent disk.");
mkdirSync(dirname(databasePath), { recursive: true, mode: 0o700 });
process.umask(0o077);

const web = spawn(process.execPath, [
  "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0",
  "--port", process.env.PORT ?? "3000",
], { stdio: "inherit" });

let reminders;
let timer;

function runReminders() {
  if (reminders) return;
  const processHandle = spawn(process.execPath, ["--experimental-strip-types", "scripts/send-reminders.mjs"], { stdio: "inherit" });
  reminders = processHandle;
  processHandle.once("close", () => {
    reminders = undefined;
  });
  processHandle.once("error", (error) => {
    console.error("Could not start MATCH reminder worker.", error.message);
  });
}

if (process.env.MATCH_RESEND_API_KEY && process.env.MATCH_MAIL_FROM
  && (process.env.MATCH_APP_ORIGIN || process.env.RENDER_EXTERNAL_URL)) {
  // Run on the same instance so the worker shares the application's SQLite disk.
  // The worker skips reminders it has already delivered.
  timer = setInterval(runReminders, 15 * 60 * 1000);
  runReminders();
}

function stop(signal) {
  clearInterval(timer);
  reminders?.kill(signal);
  web.kill(signal);
}

process.once("SIGTERM", () => stop("SIGTERM"));
process.once("SIGINT", () => stop("SIGINT"));
web.once("error", (error) => {
  console.error("Could not start MATCH.", error.message);
  process.exitCode = 1;
  clearInterval(timer);
  reminders?.kill();
});
web.once("exit", (code) => {
  clearInterval(timer);
  reminders?.kill();
  process.exitCode = code ?? 0;
});
