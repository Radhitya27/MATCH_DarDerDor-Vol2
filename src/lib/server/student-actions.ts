"use server";

import { applyPlanningEdit, planningFields } from "@/features/student/planning";
import type { Planning, PlanningEdit } from "@/features/student/planning";
import { supabaseAdmin } from "./supabase-auth";
import { studentDemoCookie } from "./demo-mode";
import { currentStudentId, isContributor } from "./account";
import { getPublishedOpportunities } from "./catalogue";
import { readPlanning, writePlanning } from "./planning-store";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createInitialPreview, getTodayDate } from "@/features/student/student.data";
import { isStudentProfile, parsePreviewState } from "@/features/student/student.logic";
import type { StudentProfile } from "@/features/student/student.types";
import { createStudentSession, findStudentSession, getStudentDatabase, hasStudentDatabase, revokeStudentSession, sessionCookie, sessionDuration, usesSupabase, writeTransaction } from "./student-db";

export async function signInStudent(email: string, password: string): Promise<"student" | "contributor" | null> {
  if (!hasStudentDatabase() || typeof email !== "string" || typeof password !== "string" || email.length > 254 || !password || password.length > 256) return null;
  const token = await createStudentSession(email.trim().toLowerCase(), password);
  if (token === null) return null;
  const jar = await cookies();
  const previous = jar.get(sessionCookie)?.value;
  if (previous) await revokeStudentSession(previous);
  jar.delete(studentDemoCookie);
  jar.set(sessionCookie, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: sessionDuration,
    secure: process.env.NODE_ENV === "production" && process.env.MATCH_INSECURE_LOCAL_COOKIE !== "1",
  });
  const studentId = await findStudentSession(token);
  return studentId !== null && await isContributor(studentId) ? "contributor" : "student";
}

export async function signOutStudent(): Promise<void> {
  if (hasStudentDatabase()) {
    const jar = await cookies();
    const token = jar.get(sessionCookie)?.value;
    if (token) await revokeStudentSession(token);
    jar.delete(sessionCookie);
  }
  redirect("/sign-in");
}

export async function persistStudentProfile(profile: StudentProfile): Promise<string | null> {
  if (!hasStudentDatabase()) return "Account services are unavailable.";
  const studentId = await currentStudentId();
  if (studentId === null || await isContributor(studentId)) return "Your session has expired. Sign in again to save your profile.";
  const today = getTodayDate();
  const academicYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 8 ? 1 : 0);
  if (!isStudentProfile(profile) || profile.entryYear > academicYear || profile.fullName.length > 80
    || profile.studyProgram.length > 100 || profile.faculty.length > 100) return "Check your required profile fields.";
  const { fullName, studyProgram, faculty, entryYear, semester, gpaRange, incomeRange, enrollmentStatus } = profile;
  const data = { fullName: fullName.trim(), studyProgram: studyProgram.trim(), faculty: faculty.trim(), entryYear, semester, gpaRange, incomeRange, enrollmentStatus };
  await getStudentDatabase().prepare(`
    INSERT INTO student_profiles (student_id, profile_json) VALUES (?, ?)
    ON CONFLICT(student_id) DO UPDATE SET profile_json = excluded.profile_json
  `).run(studentId, JSON.stringify(data));
  return null;
}

export async function editStudentPlanning(edit: PlanningEdit): Promise<Planning | null> {
  const studentId = await currentStudentId();
  if (studentId === null || await isContributor(studentId)) return null;
  const opportunities = await getPublishedOpportunities();
  return writeTransaction(async (db) => {
    if (usesSupabase()) await db.prepare("SELECT id FROM students WHERE id = ? FOR UPDATE").get(studentId);
    const result = applyPlanningEdit(await readPlanning(studentId, db), edit, opportunities);
    if (result) await writePlanning(studentId, result, db);
    return result;
  });
}

export async function deleteStudentAccount(form: FormData): Promise<void> {
  const studentId = await currentStudentId();
  if (studentId === null || await isContributor(studentId) || form.get("confirm") !== "DELETE") return;
  if (usesSupabase()) {
    const student = await getStudentDatabase().prepare("SELECT auth_user_id FROM students WHERE id = ?").get(studentId);
    if (typeof student?.auth_user_id === "string") {
      const { error } = await supabaseAdmin().admin.deleteUser(student.auth_user_id);
      if (error && error.status !== 404) throw new Error("The account could not be deleted. Try again.");
    }
  }
  await writeTransaction(async (db) => {
    await db.prepare("DELETE FROM email_tokens WHERE email = (SELECT email FROM students WHERE id = ?)").run(studentId);
    await db.prepare("DELETE FROM students WHERE id = ?").run(studentId);

  });
  (await cookies()).delete(sessionCookie);
  redirect("/sign-in");
}

export async function migrateStudentPlanning(raw: string): Promise<Planning | null> {
  const studentId = await currentStudentId();
  if (studentId === null || await isContributor(studentId) || typeof raw !== "string" || raw.length > 30_000) return null;
  const baseline = createInitialPreview(getTodayDate());
  let state;
  try {
    state = parsePreviewState({ ...JSON.parse(raw), profile: baseline.profile });
  } catch {
    return null;
  }
  const opportunities = await getPublishedOpportunities();
  const eligibleIds = new Set(opportunities.map((item) => item.id));
  const documentIds = new Set(opportunities.flatMap((item) => item.documents));
  const planning = planningFields({
    ...state,
    notes: state.notes.slice(0, 10000),
    noteItems: undefined,
    clashDays: undefined,
    savedIds: [...new Set(state.savedIds.filter((id) => eligibleIds.has(id)))],
    readyDocumentIds: [...new Set(state.readyDocumentIds.filter((id) => documentIds.has(id)))],
    teamSizes: Object.fromEntries(Object.entries(state.teamSizes).filter(([id]) => eligibleIds.has(id))),
  });
  await getStudentDatabase().prepare("INSERT INTO student_planning VALUES (?, ?) ON CONFLICT (student_id) DO NOTHING").run(studentId, JSON.stringify(planning));
  return readPlanning(studentId);
}

export async function reportRequirementError(form: FormData): Promise<boolean> {
  const studentId = await currentStudentId();
  if (studentId === null || await isContributor(studentId)) return false;
  const id = form.get("opportunity");
  const message = form.get("message");
  if (typeof message !== "string" || message.trim().length < 5 || message.length > 500
    || !(await getPublishedOpportunities()).some((item) => item.id === id)) return false;
  await getStudentDatabase().prepare(`
    INSERT INTO requirement_reports (student_id, opportunity_id, message, created_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(student_id, opportunity_id) DO UPDATE SET message = excluded.message, created_at = excluded.created_at, resolved = 0
  `).run(studentId, String(id), message.trim(), new Date().toISOString());
  return true;
}
