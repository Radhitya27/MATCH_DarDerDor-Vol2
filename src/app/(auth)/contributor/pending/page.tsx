import { hasStudentDatabase } from "@/lib/server/student-db";
import { ButtonLink } from "@/components/ui/Button";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { ContributorPendingCard } from "@/features/auth/components/ContributorPendingCard";

export const metadata: Metadata = { title: "Contributor access status" };

export default function ContributorPendingPage(): ReactElement {
  return hasStudentDatabase() ? <section><h2>Access request pending</h2><p>The MATCH team will check your affiliation and contact you if access is approved.</p><ButtonLink href="/contributor/sign-in" variant="secondary">Back to contributor sign in</ButtonLink></section> : <ContributorPendingCard />;
}
