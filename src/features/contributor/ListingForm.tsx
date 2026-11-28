"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Field";
import { saveListing } from "@/lib/server/contributor-actions";
import { documentLabels } from "@/features/student/student.data";
import type { Opportunity } from "@/features/student/student.types";
import styles from "@/features/student/student.module.css";

export function ListingForm({ listing }: { listing?: Opportunity }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    if (!form.has("intent")) form.set("intent", "draft");
    setPending(true);
    try { setError(await saveListing(form)); }
    catch { setError("Could not save this opportunity. Try again."); }
    finally { setPending(false); }
  }
  const gpa = listing?.officialRequirements?.find(({ rule }) => rule.kind === "gpa")?.rule;
  const years = listing?.officialRequirements?.find(({ rule }) => rule.kind === "entry-year")?.rule;
  return <form onSubmit={submit} className={`${styles.surface} ${styles.profileForm}`}>
    <input type="hidden" name="id" value={listing?.id ?? ""} />
    <div className={styles.formGrid}>
      <Field id="title" name="title" label="Opportunity title" defaultValue={listing?.title} maxLength={160} required />
      <Field id="organizer" name="organizer" label="Organizer" defaultValue={listing?.organizer} maxLength={160} required />
      <SelectField id="category" name="category" label="Category" defaultValue={listing?.category ?? "scholarship"}>
        <option value="scholarship">Scholarship</option><option value="competition">Competition</option>
      </SelectField>
      <Field id="deadline" name="deadline" label="Deadline" type="date" defaultValue={listing?.deadline} required />
      <Field id="poster" name="poster" label="Announcement poster (up to 512 KB)" type="file" accept="image/png,image/jpeg,image/webp" />
      <Field id="source" name="source" label="Official source URL" type="url" defaultValue={listing?.sourceUrl ?? ""} />
      <Field id="gpa" name="gpa" label="Minimum GPA (optional)" type="number" min={0} max={4} step="0.01" defaultValue={gpa?.kind === "gpa" ? gpa.minimum : ""} />
      <Field id="entryFrom" name="entryFrom" label="Earliest entry year" type="number" min={2000} max={2100} defaultValue={years?.kind === "entry-year" ? years.from : ""} />
      <Field id="entryThrough" name="entryThrough" label="Latest entry year" type="number" min={2000} max={2100} defaultValue={years?.kind === "entry-year" ? years.through : ""} />
      <Field id="minimum" name="minimum" label="Minimum team size" type="number" min={1} max={50} defaultValue={listing?.teamRequirement?.minimum} />
      <Field id="maximum" name="maximum" label="Maximum team size" type="number" min={1} max={50} defaultValue={listing?.teamRequirement?.maximum} />
    </div>
    {listing?.poster.startsWith("/media/poster/") && <img src={listing.poster} width={160} alt="Current announcement poster" />}
    <label className={styles.textareaLabel}>Description<textarea name="description" className={styles.textarea} defaultValue={listing?.description} maxLength={2000} required /></label>
    <label className={styles.textareaLabel}>Official requirements to review manually, one per line<textarea name="requirements" className={styles.textarea} defaultValue={listing?.officialRequirements?.filter(({ rule }) => rule.kind === "manual").map(({ sourceText }) => sourceText).join("\n")} maxLength={7500} /></label>
    <label className={styles.textareaLabel}>Required documents, one per line<textarea name="documents" className={styles.textarea} defaultValue={listing?.documents.map((id) => listing.customDocumentLabels?.[id] ?? documentLabels[id] ?? id).join("\n")} maxLength={7500} /></label>
    {error && <p role="alert" className={styles.errorNotice}>{error}</p>}
    <div className={styles.formActions}>
      <Button type="submit" name="intent" value="draft" disabled={pending} variant="secondary">Save draft</Button>
      <Button type="submit" name="intent" value="pending" disabled={pending} variant="primary">Send to verification</Button>
    </div>
  </form>;
}
