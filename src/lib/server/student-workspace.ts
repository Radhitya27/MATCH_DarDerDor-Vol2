import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { officialOpportunities } from "@/features/student/official-opportunities";
import { createInitialPreview, createSampleOpportunities, getTodayDate } from "@/features/student/student.data";
import { isStudentProfile } from "@/features/student/student.logic";
import type { StudentProfile } from "@/features/student/student.types";
import { findStudentSession, getStudentDatabase, hasStudentDatabase, sessionCookie } from "./student-db";

export function getWorkspaceOpportunities() {
  return hasStudentDatabase() ? officialOpportunities : createSampleOpportunities(getTodayDate());
}

export async function getStudentAccount() {
  if (!hasStudentDatabase()) return null;
  const studentId = findStudentSession((await cookies()).get(sessionCookie)?.value);
  if (studentId === null) redirect("/sign-in");
  const row = getStudentDatabase().prepare("SELECT profile_json FROM student_profiles WHERE student_id = ?").get(studentId);
  const stored: unknown = typeof row?.profile_json === "string" ? JSON.parse(row.profile_json) : null;
  const profile: StudentProfile = isStudentProfile(stored) ? stored : {
    fullName: "", studyProgram: "", faculty: "", entryYear: 0, semester: 0, gpaRange: "", incomeRange: "",
  };
  const initial = createInitialPreview(getTodayDate());
  return {
    storageKey: `match.student-planning.${studentId}`,
    initial: { ...initial, profile, savedIds: [], readyDocumentIds: [] },
    opportunities: officialOpportunities,
  };
}
