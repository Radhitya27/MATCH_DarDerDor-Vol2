import { hasStudentDatabase } from "@/lib/server/student-db";
import { redirect } from "next/navigation";
import { hasEmailAccounts } from "@/lib/server/email-accounts";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { VerifyEmailCard } from "@/features/auth/components/VerifyEmailCard";

export const metadata: Metadata = { title: "Verify your email", referrer: "no-referrer", robots: { index: false, follow: false } };

export default function VerifyEmailPage(): ReactElement {
  if (hasStudentDatabase() && !hasEmailAccounts()) redirect("/sign-in");
  return <VerifyEmailCard emailAccounts={hasEmailAccounts()} />;
}
