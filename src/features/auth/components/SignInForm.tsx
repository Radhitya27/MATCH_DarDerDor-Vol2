"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInStudent } from "@/lib/server/student-actions";
import type { FormEvent, ReactElement } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { signIn } from "../auth.service";
import type { SignInResponse } from "../auth.types";
import { FormValidationError, readRequiredField } from "../auth.validation";
import { useSubmission } from "../hooks/useSubmission";
import { FormFeedback } from "./FormFeedback";
import styles from "./auth.module.css";

export function SignInForm({ accountMode }: Readonly<{ accountMode: boolean }>): ReactElement {
  const router = useRouter();
  const { state, submit } = useSubmission();

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const data: FormData = new FormData(event.currentTarget);
    await submit(async (): Promise<string> => {
      const email = readRequiredField(data, "email").trim();
      const password = readRequiredField(data, "password");
      if (accountMode) {
        if (!await signInStudent(email, password)) throw new FormValidationError("Sign-in failed. Check your details or try again in 15 minutes.");
        router.replace("/profile");
        return "Opening your student profile…";
      }
      const session: SignInResponse = await signIn({ email, password });
      return `You are signed in as a ${session.role}. Your MATCH session is ready.`;
    });
  }

  return (
    <div className={styles.cardContent}>
      <div className={styles.cardHeading}><h2>Welcome back</h2><p>Your next opportunity starts here.</p></div>
      <form className={styles.form} onSubmit={handleSubmit} aria-busy={state.status === "submitting"}>
        <Field id="email" name="email" label="Email" type="email" placeholder="Enter your email" autoComplete="username" required />
        <Field id="password" name="password" label="Password" type="password" placeholder="Enter password" autoComplete="current-password" required />
        {!accountMode && <Link className={styles.forgotLink} href="/forgot-password">Forgot password?</Link>}
        <FormFeedback state={state} />
        <div className={styles.submitButton}><Button type="submit" variant="primary" disabled={state.status === "submitting"}>{state.status === "submitting" ? "Signing in…" : "Sign in"}</Button></div>
      </form>
      {accountMode ? <p>Use the student account provided by the MATCH team.</p> : <>
      <div className={styles.alternativeActions}>
        <ButtonLink href="/sign-up" variant="secondary">Create student account</ButtonLink>
      </div>
      <Link className={styles.textLink} href="/contributor/request-access">Request contributor access</Link>
      <Link className={styles.subtleLink} href="/home">Explore student preview</Link>
      </>}
    </div>
  );
}
