import { hasStudentDatabase } from "@/lib/server/student-db";
import { redirect } from "next/navigation";
import { hasEmailAccounts } from "@/lib/server/email-accounts";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";

export const metadata: Metadata = { title: "Reset password", referrer: "no-referrer", robots: { index: false, follow: false } };

export default function ResetPasswordPage(): ReactElement {
  if (hasStudentDatabase() && !hasEmailAccounts()) redirect("/sign-in");
  return <ResetPasswordForm emailAccounts={hasEmailAccounts()} />;
}
