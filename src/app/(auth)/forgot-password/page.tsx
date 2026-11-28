import { hasStudentDatabase } from "@/lib/server/student-db";
import { redirect } from "next/navigation";
import { hasEmailAccounts } from "@/lib/server/email-accounts";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage(): ReactElement {
  if (hasStudentDatabase() && !hasEmailAccounts()) redirect("/sign-in");
  return <ForgotPasswordForm emailAccounts={hasEmailAccounts()} />;
}
