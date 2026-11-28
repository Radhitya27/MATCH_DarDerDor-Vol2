"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { reportRequirementError } from "@/lib/server/student-actions";
import styles from "../student.module.css";

export function RequirementReport({ id }: { id: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    setStatus("sending");
    try { setStatus(await reportRequirementError(new FormData(event.currentTarget)) ? "sent" : "error"); }
    catch { setStatus("error"); }
  }
  return <details className={styles.surface}>
    <summary>Report a requirement error</summary>
    {status === "sent" ? <p role="status">Report submitted for review.</p> : <form onSubmit={submit} className={styles.profileForm}>
      <input type="hidden" name="opportunity" value={id} />
      <label className={styles.textareaLabel}>What needs correcting?<textarea name="message" minLength={5} maxLength={500} required className={styles.textarea} /></label>
      {status === "error" && <p role="alert">The report could not be submitted. Check your session and try again.</p>}
      <Button type="submit" variant="secondary" disabled={status === "sending"}>Submit report</Button>
    </form>}
  </details>;
}
