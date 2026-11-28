import { hasStudentDatabase } from "@/lib/server/student-db";
import { redirect } from "next/navigation";
import { hasEmailAccounts } from "@/lib/server/email-accounts";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { StudentRegistrationForm } from "@/features/auth/components/StudentRegistrationForm";

export const metadata: Metadata = { title: "Create your account" };

export default function SignUpPage(): ReactElement {
  if (hasStudentDatabase() && !hasEmailAccounts()) redirect("/sign-in");
  return <StudentRegistrationForm emailAccounts={hasEmailAccounts()} />;
}
