import { connection } from "next/server";
import type { ReactElement, ReactNode } from "react";
import { StudentPreviewProvider } from "@/features/student/StudentPreviewProvider";
import { StudentShell } from "@/features/student/components/StudentShell";

import { getStudentAccount } from "@/lib/server/student-workspace";

export default async function StudentLayout({ children }: Readonly<{ children: ReactNode }>): Promise<ReactElement> {
  await connection();
  const account = await getStudentAccount();
  return <StudentPreviewProvider account={account}><StudentShell>{children}</StudentShell></StudentPreviewProvider>;
}
