import { connection } from "next/server";
import type { ReactElement, ReactNode } from "react";
import { AuthShell } from "@/features/auth/components/AuthShell";

import { hasStudentDatabase } from "@/lib/server/student-db";

export default async function AuthLayout({ children }: Readonly<{ children: ReactNode }>): Promise<ReactElement> {
  await connection();
  return <AuthShell accountMode={hasStudentDatabase()}>{children}</AuthShell>;
}
