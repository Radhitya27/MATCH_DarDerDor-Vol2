import { cookies } from "next/headers";

export const studentDemoCookie = "match_student_demo";

export async function isStudentDemo(): Promise<boolean> {
  return (await cookies()).get(studentDemoCookie)?.value === "1";
}
