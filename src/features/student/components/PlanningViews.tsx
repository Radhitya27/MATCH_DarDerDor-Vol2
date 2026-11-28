"use client";

import { CheckCircle2, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { FormEvent, ReactElement } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { getTodayDate } from "../student.data";
import { isOpenOpportunity, isReadyToSubmit } from "../student.logic";
import type { Opportunity } from "../student.types";
import { useStudentPreview } from "../StudentPreviewProvider";
import { BoardList } from "./PersonalBoard";
import { OpportunityCard } from "./OpportunityCard";
import styles from "../student.module.css";

export function ReadyToSubmit(): ReactElement {
  const { state, opportunities } = useStudentPreview();
  const ready: readonly Opportunity[] = opportunities.filter((item: Opportunity): boolean => state.savedIds.includes(item.id) && isOpenOpportunity(item, getTodayDate()) && isReadyToSubmit(item, state, getTodayDate()));
  return <><div className={styles.pageHeading}><div><p className={styles.eyebrow}>Your preparation is paying off</p><h1>Ready to submit</h1><p>Saved, open opportunities where your profile meets every requirement and all documents and any team requirements are ready. Submit applications through the official organizer.</p></div><Link href="/board" className={styles.textLink}>Back to My Board</Link></div>{ready.length > 0 ? <BoardList opportunities={ready} /> : <div className={styles.emptyState}><CheckCircle2 size={32} aria-hidden="true" /><h2>A few more boxes to tick</h2><p>Meet the eligibility requirements and finish a saved opportunity's document checklist to see it here.</p><ButtonLink href="/board" variant="primary">Open my board</ButtonLink></div>}</>;
}

export function NotesView(): ReactElement {
  const { state, putNote, deleteNote, pending } = useStudentPreview();
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const items = state.noteItems ?? [];

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const existing = items.find((note) => note.id === editing);
    const saved = await putNote({ id: existing?.id ?? crypto.randomUUID(), text: draft, ready: existing?.ready ?? false });
    if (saved) { setEditing(null); setDraft(""); }
  }

  return <>
    <div className={styles.pageHeading}><h1>My notes</h1></div>
    <section className={styles.surface}>
      <h2>Reusable preparation notes</h2>
      {state.notes && <details><summary>Previous notes</summary><p>{state.notes}</p></details>}
      {items.length === 0 && <p>No notes yet.</p>}
      {items.map((note) => <div className={`${styles.documentRow} ${styles.sectionHeading}`} key={note.id}>
        <label className={styles.checkboxRow}><input type="checkbox" checked={note.ready} disabled={pending}
          onChange={(event) => { void putNote({ ...note, ready: event.currentTarget.checked }); }} />{note.text}</label>
        <div className={styles.formActions}>
          <Button type="button" variant="secondary" onClick={() => { setEditing(note.id); setDraft(note.text); }}>Edit</Button>
          <details><summary>Delete</summary><Button type="button" variant="secondary" disabled={pending}
            onClick={() => { void deleteNote(note.id); }}>Confirm deletion</Button></details>
        </div>
      </div>)}
      <form className={styles.profileForm} onSubmit={handleSave}>
        <label className={styles.textareaLabel}>{editing ? "Edit note" : "New note"}<textarea className={styles.textarea}
          maxLength={500} required value={draft} onChange={(event) => setDraft(event.currentTarget.value)} /></label>
        <div className={styles.formActions}>
          <Button type="submit" variant="primary" disabled={pending}>{editing ? "Save note" : "Add note"}</Button>
          {editing && <Button type="button" variant="secondary" onClick={() => { setEditing(null); setDraft(""); }}>Cancel</Button>}
        </div>
      </form>
    </section>
  </>;
}

export function TeamView(): ReactElement {
  const { state, opportunities } = useStudentPreview();
  const competitions: readonly Opportunity[] = opportunities.filter((item: Opportunity): boolean => item.category === "competition" && state.savedIds.includes(item.id) && isOpenOpportunity(item, getTodayDate()));
  return <><div className={styles.pageHeading}><div><p className={styles.eyebrow}>Good things happen together</p><h1>Team planning</h1><p>Your saved competitions, ready for a conversation with potential teammates.</p></div><Link href="/notes" className={styles.textLink}>Open my notes</Link></div><div className={styles.surface}><div className={styles.settingsHeading}><span className={styles.metricIcon}><Users size={22} aria-hidden="true" /></span><div><h2>Plan before you team up</h2><p>Keep teammate ideas and questions in My Notes. This preview does not create teams or contact other students.</p></div></div></div><div className={styles.discoveryGrid}>{competitions.map((item: Opportunity): ReactElement => <OpportunityCard key={item.id} opportunity={item} />)}</div>{competitions.length === 0 && <div className={styles.emptyState}><h2>No saved competitions yet</h2><ButtonLink href="/opportunities" variant="primary">Discover competitions</ButtonLink></div>}</>;
}
