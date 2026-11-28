"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTodayDate } from "@/features/student/student.data";
import { isStudentProfile } from "@/features/student/student.logic";
import type { StudentProfile } from "@/features/student/student.types";
import { createStudentSession, findStudentSession, getStudentDatabase, hasStudentDatabase, revokeStudentSession, sessionCookie, sessionDuration } from "./student-db";

export async function signInStudent(email: string, password: string): Promise<boolean> {
  if (!hasStudentDatabase() || typeof email !== "string" || typeof password !== "string" || email.length > 254 || !password || password.length > 256) return false;
  const token = createStudentSession(email.trim().toLowerCase(), password);
  if (token === null) return false;
  const jar = await cookies();
  const previous = jar.get(sessionCookie)?.value;
  if (previous) revokeStudentSession(previous);
  jar.set(sessionCookie, token, {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: sessionDuration,
    secure: process.env.NODE_ENV === "production" && process.env.MATCH_INSECURE_LOCAL_COOKIE !== "1",
  });
  return true;
}

export async function signOutStudent(): Promise<void> {
  if (hasStudentDatabase()) {
    const jar = await cookies();
    const token = jar.get(sessionCookie)?.value;
    if (token) revokeStudentSession(token);
    jar.delete(sessionCookie);
  }
  redirect("/sign-in");
}

export async function persistStudentProfile(profile: StudentProfile): Promise<string | null> {
  if (!hasStudentDatabase()) return "Account services are unavailable.";
  const studentId = findStudentSession((await cookies()).get(sessionCookie)?.value);
  if (studentId === null) return "Your session has expired. Sign in again to save your profile.";
  const today = getTodayDate();
  const academicYear = Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 8 ? 1 : 0);
  if (!isStudentProfile(profile) || profile.entryYear > academicYear || profile.fullName.length > 80
    || profile.studyProgram.length > 100 || profile.faculty.length > 100) return "Check your required profile fields.";
  const { fullName, studyProgram, faculty, entryYear, semester, gpaRange, incomeRange } = profile;
  const data = { fullName: fullName.trim(), studyProgram: studyProgram.trim(), faculty: faculty.trim(), entryYear, semester, gpaRange, incomeRange };
  getStudentDatabase().prepare(`
    INSERT INTO student_profiles (student_id, profile_json) VALUES (?, ?)
    ON CONFLICT(student_id) DO UPDATE SET profile_json = excluded.profile_json
  `).run(studentId, JSON.stringify(data));
  return null;
}
