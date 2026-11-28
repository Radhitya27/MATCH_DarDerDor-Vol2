"use client";

import { completeAccountEmail } from "@/lib/server/email-account-actions";
import { Mail } from "lucide-react";
import type { FormEvent, ReactElement } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { verifyStudentEmail } from "../auth.service";
import { FormValidationError, readRequiredField, validateNewPassword } from "../auth.validation";
import { useAuthLinkToken } from "../hooks/useAuthLinkToken";
import { useSubmission } from "../hooks/useSubmission";
import { FormFeedback } from "./FormFeedback";
import { NewPasswordFields } from "./NewPasswordFields";
import { ResendVerificationForm } from "./ResendVerificationForm";
import styles from "./auth.module.css";

export function VerifyEmailCard({ emailAccounts, hostedAccounts }: { emailAccounts: boolean; hostedAccounts: boolean }): ReactElement {
  const link = useAuthLinkToken();
  const { state, submit } = useSubmission();
  const invitationOnly = hostedAccounts && !emailAccounts;

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    await submit(async (): Promise<string> => {
      if (link.status !== "ready") throw new FormValidationError("Open the verification link from your ITB inbox to verify your email.");
      if (hostedAccounts) {
        const password = validateNewPassword(readRequiredField(data, "password"), readRequiredField(data, "confirmation"));
        if (!await completeAccountEmail(link.token, password, "register")) throw new FormValidationError("This link expired or has already been used.");
      } else await verifyStudentEmail({ token: link.token });
      return "Your MATCH account is ready. Sign in to complete your student profile.";
    });
  }

  return (
    <div className={styles.cardContent}>
      <div className={styles.cardHeading}><h2>{state.status === "success" ? "Account ready" : invitationOnly ? "Set your MATCH password" : "Verify your ITB email"}</h2><p>One more step to get your student account ready.</p></div>
      <span className={styles.messageIcon}><Mail size={26} aria-hidden="true" /></span>
      {link.status === "loading" && <p className={styles.statusDescription} role="status">Reading your verification link…</p>}
      {link.status === "missing" && <p className={styles.statusDescription}>{invitationOnly ? "Open the private invitation link from the MATCH team." : "Open the verification link in your ITB inbox or check your spam folder."}</p>}
      {link.status === "ready" && state.status !== "success" && <form className={styles.form} onSubmit={handleSubmit} aria-busy={state.status === "submitting"}>
        <p className={styles.statusDescription}>{invitationOnly ? "Choose a password to finish setting up your student account." : "Confirm your email to continue setting up your student account."}</p>
        {hostedAccounts && <NewPasswordFields />}
        <FormFeedback state={state} />
        <Button type="submit" variant="primary" disabled={state.status === "submitting"}>{state.status === "submitting" ? "Setting up account…" : invitationOnly ? "Create account" : "Verify email"}</Button>
      </form>}
      {state.status === "success" ? <FormFeedback state={state} /> : link.status !== "loading" && !invitationOnly && <ResendVerificationForm emailAccounts={emailAccounts} />}
      <ButtonLink href="/sign-in" variant="secondary">Back to sign in</ButtonLink>
    </div>
  );
}
