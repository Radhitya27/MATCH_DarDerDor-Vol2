import { provisionStudent } from "../src/lib/server/student-db.ts";

const email = process.argv[2]?.trim().toLowerCase();
const role = process.argv[3] ?? "student";
const emailPattern = role === "student" ? /^[^\s@]+@(?:[a-z0-9-]+\.)*itb\.ac\.id$/ : /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
if (!["student", "contributor", "admin"].includes(role) || !(process.env.MATCH_DB_PATH || process.env.MATCH_DATABASE_URL || process.env.POSTGRES_URL) || !email || !emailPattern.test(email)) {
  console.error("Set MATCH_DB_PATH, MATCH_DATABASE_URL, or POSTGRES_URL and pass an email and role (student, contributor, or admin). Students need an ITB email.");
  process.exit(1);
}

process.stdin.setEncoding("utf8");
let password = "";
for await (const chunk of process.stdin) password += chunk;
password = password.replace(/\r?\n$/, "");
if (password.length < 12 || password.length > 256) {
  console.error("Provide a password of 12–256 characters through stdin.");
  process.exit(1);
}

await provisionStudent(email, password, role);
console.log("Account created.");
