import { createInitialPreview, getTodayDate } from "@/features/student/student.data";
import { planningFields } from "@/features/student/planning";
import type { Planning } from "@/features/student/planning";
import { getStudentDatabase } from "./student-db";

export async function readPlanning(studentId: number, db = getStudentDatabase()): Promise<Planning> {
  const row = await db.prepare("SELECT planning_json FROM student_planning WHERE student_id = ?").get(studentId);
  return row ? JSON.parse(String(row.planning_json)) as Planning :
    planningFields({ ...createInitialPreview(getTodayDate()), savedIds: [], readyDocumentIds: [] });
}

export async function writePlanning(studentId: number, state: Planning, db = getStudentDatabase()): Promise<void> {
  await db.prepare(`
    INSERT INTO student_planning VALUES (?, ?)
    ON CONFLICT(student_id) DO UPDATE SET planning_json = excluded.planning_json
  `).run(studentId, JSON.stringify(state));
}
