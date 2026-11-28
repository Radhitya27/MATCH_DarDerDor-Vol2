import { hasEmailAccounts } from "@/lib/server/email-accounts";
import { connection } from "next/server";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { SignInForm } from "@/features/auth/components/SignInForm";

import { hasStudentDatabase } from "@/lib/server/student-db";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage(): Promise<ReactElement> {
  await connection();
  return <SignInForm emailAccounts={hasEmailAccounts()} accountMode={hasStudentDatabase()} />;
}
