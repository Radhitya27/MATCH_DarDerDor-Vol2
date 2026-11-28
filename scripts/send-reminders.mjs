import { createHash } from "node:crypto";
import { getStudentDatabase, hasStudentDatabase } from "../src/lib/server/student-db.ts";
import { canSendEmail, matchAppOrigin, sendMatchEmail } from "../src/lib/server/email.ts";
import { officialOpportunities } from "../src/features/student/official-opportunities.ts";
import { getTodayDate, shiftDate } from "../src/features/student/student.data.ts";

const origin = matchAppOrigin();
if (!hasStudentDatabase() || !canSendEmail() || !origin) {
  console.error("Configure MATCH_DB_PATH, MATCH_APP_ORIGIN, MATCH_RESEND_API_KEY, and MATCH_MAIL_FROM.");
  process.exit(1);
}

const db = getStudentDatabase();
const published = new Map(officialOpportunities.map((item) => [item.id, item]));
for (const { published_data } of db.prepare("SELECT published_data FROM catalogue WHERE published_data IS NOT NULL").all()) {
  const item = JSON.parse(published_data);
  published.set(item.id, item);
}
const students = db.prepare("SELECT s.id, s.email, p.planning_json FROM student_planning p JOIN students s ON p.student_id = s.id").all();
const alreadyDelivered = db.prepare("SELECT 1 FROM delivered_reminders WHERE student_id = ? AND opportunity_id = ? AND deadline = ? AND offset_days = ?");
const recordDelivery = db.prepare("INSERT OR IGNORE INTO delivered_reminders VALUES (?, ?, ?, ?)");
const today = getTodayDate();
let delivered = 0;

for (const student of students) {
  const planning = JSON.parse(student.planning_json);
  for (const id of planning.savedIds) {
    const item = published.get(id);
    if (!item || item.listingType !== "application" || item.deadline <= today) continue;
    for (const [days, enabled] of [[7, planning.reminders.sevenDays], [3, planning.reminders.threeDays], [1, planning.reminders.oneDay]]) {
      if (!enabled || shiftDate(item.deadline, -days) !== today) continue;
      const fields = [student.id, item.id, item.deadline, days];
      if (alreadyDelivered.get(...fields)) continue;
      const key = createHash("sha256").update(JSON.stringify([student.email, ...fields])).digest("hex");
      try {
        await sendMatchEmail(student.email, `MATCH deadline reminder · H-${days}`,
          `${item.title} closes on ${item.deadline}.\nReview your application checklist:\n${origin}/opportunities/${encodeURIComponent(item.id)}/checklist`, `match-reminder-${key}`);
        recordDelivery.run(...fields);
        delivered += 1;
      } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
      }
    }
  }
}
console.log(`MATCH reminders sent: ${delivered}`);
