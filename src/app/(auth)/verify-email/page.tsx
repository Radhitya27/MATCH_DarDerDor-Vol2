import { hasStudentDatabase } from "@/lib/server/student-db";
import { hasEmailAccounts } from "@/lib/server/email-accounts";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { VerifyEmailCard } from "@/features/auth/components/VerifyEmailCard";

export const metadata: Metadata = { title: "Verify your email", referrer: "no-referrer", robots: { index: false, follow: false } };

export default function VerifyEmailPage(): ReactElement {
  return <VerifyEmailCard emailAccounts={hasEmailAccounts()} hostedAccounts={hasStudentDatabase()} />;
}
