import { provisionStudent } from "../src/lib/server/student-db.ts";

const email = process.argv[2]?.trim().toLowerCase();
if (!process.env.MATCH_DB_PATH || !email || !/^[^\s@]+@(?:[a-z0-9-]+\.)*itb\.ac\.id$/.test(email)) {
  console.error("Set MATCH_DB_PATH and pass the student's ITB email address.");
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

provisionStudent(email, password);
console.log("Student account created.");
