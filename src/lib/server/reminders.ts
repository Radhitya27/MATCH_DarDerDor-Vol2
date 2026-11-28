import { createHash } from "node:crypto";
import { getStudentDatabase, hasStudentDatabase } from "./student-db.ts";
import { canSendEmail, matchAppOrigin, sendMatchEmail } from "./email.ts";
import { officialOpportunities } from "../../features/student/official-opportunities.ts";
import { createInitialPreview, getTodayDate, shiftDate } from "../../features/student/student.data.ts";
import { getApplicationReadiness, isStudentProfile } from "../../features/student/student.logic.ts";
import type { Planning } from "../../features/student/planning";
import type { Opportunity } from "../../features/student/student.types";

export async function sendDueReminders() {
  const origin = matchAppOrigin();
  if (!hasStudentDatabase() || !canSendEmail() || !origin) {
    return { delivered: 0, failed: 0, configured: false };
  }
  const db = getStudentDatabase();
  const published = new Map(officialOpportunities.map((item) => [item.id, item]));
  for (const { published_data } of await db.prepare("SELECT published_data FROM catalogue WHERE published_data IS NOT NULL").all()) {
    const item = JSON.parse(String(published_data)) as Opportunity;
    published.set(item.id, item);
  }
  const students = await db.prepare(`
    SELECT s.id, s.email, p.planning_json, f.profile_json
    FROM student_planning p JOIN students s ON p.student_id = s.id
    LEFT JOIN student_profiles f ON f.student_id = s.id
  `).all();
  const alreadyDelivered = db.prepare("SELECT 1 FROM delivered_reminders WHERE student_id = ? AND opportunity_id = ? AND deadline = ? AND offset_days = ?");
  const recordDelivery = db.prepare("INSERT INTO delivered_reminders VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING");
  const today = getTodayDate();
  let delivered = 0, failed = 0;
  for (const student of students) {
    if (typeof student.email !== "string" || typeof student.id !== "number") continue;
    const planning = JSON.parse(String(student.planning_json)) as Planning;
    const stored: unknown = typeof student.profile_json === "string" ? JSON.parse(student.profile_json) : null;
    const state = { ...createInitialPreview(today), ...planning,
      profile: isStudentProfile(stored) ? stored : { fullName: "", studyProgram: "", faculty: "", entryYear: 0, semester: 0, gpaRange: "" as const, incomeRange: "" as const },
    };
    for (const id of planning.savedIds) {
      const item = published.get(id);
      if (!item || item.listingType !== "application" || item.deadline <= today || getApplicationReadiness(item, state, today).ready) continue;
      for (const [days, enabled] of [[7, planning.reminders.sevenDays], [3, planning.reminders.threeDays], [1, planning.reminders.oneDay]] as const) {
        if (!enabled || shiftDate(item.deadline, -days) !== today) continue;
        const fields = [student.id, item.id, item.deadline, days] as const;
        if (await alreadyDelivered.get(...fields)) continue;
        const key = createHash("sha256").update(JSON.stringify([student.email, ...fields])).digest("hex");
        try {
          await sendMatchEmail(student.email, `MATCH deadline reminder · H-${days}`,
            `${item.title} closes on ${item.deadline}.\nReview your application checklist:\n${origin}/opportunities/${encodeURIComponent(item.id)}/checklist`, `match-reminder-${key}`);
          await recordDelivery.run(...fields);
          delivered += 1;
        } catch (error) {
          console.error(error instanceof Error ? error.message : "Could not send a MATCH reminder.");
          failed += 1;
        }
      }
    }
  }
  return { delivered, failed, configured: true };
}
