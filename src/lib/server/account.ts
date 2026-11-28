import { isStudentDemo } from "./demo-mode";
import { cookies } from "next/headers";
import { findStudentSession, getStudentDatabase, hasStudentDatabase, sessionCookie } from "./student-db";

export async function currentStudentId(): Promise<number | null> {
  return hasStudentDatabase() && !await isStudentDemo() ? findStudentSession((await cookies()).get(sessionCookie)?.value) : null;
}

export async function getContributor(studentId: number) {
  return await getStudentDatabase().prepare("SELECT admin FROM contributor_accounts WHERE student_id = ?").get(studentId);
}

export async function isContributor(studentId: number): Promise<boolean> {
  return Boolean(await getContributor(studentId));
}
