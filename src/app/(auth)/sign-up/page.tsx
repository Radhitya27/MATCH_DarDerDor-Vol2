import { hasStudentDatabase } from "@/lib/server/student-db";
import { Button, ButtonLink } from "@/components/ui/Button";
import styles from "@/features/auth/components/auth.module.css";
import { openStudentDemo } from "@/lib/server/demo-actions";
import { hasEmailAccounts } from "@/lib/server/email-accounts";
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { StudentRegistrationForm } from "@/features/auth/components/StudentRegistrationForm";

export const metadata: Metadata = { title: "Create your account" };

export default function SignUpPage(): ReactElement {
  const emailAccounts = hasEmailAccounts();
  if (hasStudentDatabase() && !emailAccounts) {
    return <div className={styles.cardContent}>
      <div className={styles.cardHeading}>
        <h2>Create a student account</h2>
        <p>Email verification is temporarily unavailable. Contact the MATCH team to request an account with your ITB email.</p>
      </div>
      <form action={openStudentDemo}><Button type="submit" variant="primary">Open interactive demo</Button></form>
      <ButtonLink href="/sign-in" variant="secondary">Back to sign in</ButtonLink>
    </div>;
  }
  return <StudentRegistrationForm emailAccounts={emailAccounts} />;
}
