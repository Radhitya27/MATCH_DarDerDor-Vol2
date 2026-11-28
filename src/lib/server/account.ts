import { cookies } from "next/headers";
import { findStudentSession, getStudentDatabase, hasStudentDatabase, sessionCookie } from "./student-db";

export async function currentStudentId(): Promise<number | null> {
  return hasStudentDatabase() ? findStudentSession((await cookies()).get(sessionCookie)?.value) : null;
}

export function getContributor(studentId: number) {
  return getStudentDatabase().prepare("SELECT admin FROM contributor_accounts WHERE student_id = ?").get(studentId);
}

export function isContributor(studentId: number): boolean {
  return Boolean(getContributor(studentId));
}
