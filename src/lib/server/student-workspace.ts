import { isStudentDemo } from "./demo-mode";
import { redirect } from "next/navigation";
import { getPublishedOpportunities } from "./catalogue";
import { currentStudentId, isContributor } from "./account";
import { readPlanning } from "./planning-store";
import { createInitialPreview, createPreviewOpportunities, getTodayDate } from "@/features/student/student.data";
import { getApplicationReadiness, isStudentProfile } from "@/features/student/student.logic";
import type { StudentProfile } from "@/features/student/student.types";
import { getStudentDatabase, hasStudentDatabase } from "./student-db";

export async function getWorkspaceOpportunities() {
  return hasStudentDatabase() && !await isStudentDemo() ? getPublishedOpportunities() : createPreviewOpportunities(getTodayDate());
}

export async function getStudentAccount() {
  if (!hasStudentDatabase() || await isStudentDemo()) return null;
  const studentId = await currentStudentId();
  if (studentId === null) redirect("/sign-in");
  if (await isContributor(studentId)) redirect("/contributor/workspace");
  const row = await getStudentDatabase().prepare("SELECT profile_json FROM student_profiles WHERE student_id = ?").get(studentId);
  const stored: unknown = typeof row?.profile_json === "string" ? JSON.parse(row.profile_json) : null;
  const profile: StudentProfile = isStudentProfile(stored) ? stored : {
    fullName: "", studyProgram: "", faculty: "", entryYear: 0, semester: 0, gpaRange: "", incomeRange: "",
  };
  const today = getTodayDate();
  const [planning, opportunities] = await Promise.all([readPlanning(studentId), getPublishedOpportunities()]);
  const initial = { ...createInitialPreview(today), ...planning, profile };
  const evaluations = Object.fromEntries(opportunities.map((item) => [item.id, getApplicationReadiness(item, initial, today)]));
  return {
    legacyStorageKey: `match.student-planning.${studentId}`,
    initial, opportunities, evaluations,
  };
}
