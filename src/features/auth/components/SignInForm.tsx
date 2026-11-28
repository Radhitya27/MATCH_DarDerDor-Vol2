"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { openStudentDemo } from "@/lib/server/demo-actions";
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

export function SignInForm({ accountMode, contributor = false, emailAccounts = false }: Readonly<{ accountMode: boolean; contributor?: boolean; emailAccounts?: boolean }>): ReactElement {
  const router = useRouter();
  const { state, submit } = useSubmission();

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const data: FormData = new FormData(event.currentTarget);
    await submit(async (): Promise<string> => {
      const email = readRequiredField(data, "email").trim();
      const password = readRequiredField(data, "password");
      if (accountMode) {
        const role = await signInStudent(email, password);
        if (!role) throw new FormValidationError("Sign-in failed. Check your details or try again in 15 minutes.");
        router.replace(role === "contributor" ? "/contributor/workspace" : "/profile");
        return "Opening your MATCH workspace…";
      }
      const session: SignInResponse = await signIn({ email, password });
      return `You are signed in as a ${session.role}. Your MATCH session is ready.`;
    });
  }

  return (
    <div className={styles.cardContent}>
      <div className={styles.cardHeading}><h2>{contributor ? "Contributor sign in" : "Welcome back"}</h2><p>Your next opportunity starts here.</p></div>
      <form className={styles.form} onSubmit={handleSubmit} aria-busy={state.status === "submitting"}>
        <Field id="email" name="email" label="Email" type="email" placeholder="Enter your email" autoComplete="username" required />
        <Field id="password" name="password" label="Password" type="password" placeholder="Enter password" autoComplete="current-password" required />
        {(!accountMode || emailAccounts) && <Link className={styles.forgotLink} href="/forgot-password">Forgot password?</Link>}
        <FormFeedback state={state} />
        <div className={styles.submitButton}><Button type="submit" variant="primary" disabled={state.status === "submitting"}>{state.status === "submitting" ? "Signing in…" : "Sign in"}</Button></div>
      </form>
      {accountMode ? <>
        {!emailAccounts && <p>Existing MATCH accounts can sign in. Self-service registration is temporarily unavailable.</p>}
        {!contributor && <ButtonLink href="/sign-up" variant="secondary">Create student account</ButtonLink>}
        {!contributor && <ButtonLink href="/contributor/sign-in" variant="secondary">Contributor sign in</ButtonLink>}
        {!contributor && <form action={openStudentDemo}><Button type="submit" variant="secondary">Returning student demo</Button></form>}
        <Link className={styles.textLink} href="/contributor/request-access">Request contributor access</Link>
      </> : <>
      <div className={styles.alternativeActions}>
        <ButtonLink href="/sign-up" variant="secondary">Create student account</ButtonLink>
      </div>
      <Link className={styles.textLink} href="/contributor/request-access">Request contributor access</Link>
      <Link className={styles.subtleLink} href="/home">Explore student preview</Link>
      </>}
    </div>
  );
}
