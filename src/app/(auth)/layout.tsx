import { connection } from "next/server";
import type { ReactElement, ReactNode } from "react";
import { AuthShell } from "@/features/auth/components/AuthShell";

export default async function AuthLayout({ children }: Readonly<{ children: ReactNode }>): Promise<ReactElement> {
  await connection();
  return <AuthShell>{children}</AuthShell>;
}
