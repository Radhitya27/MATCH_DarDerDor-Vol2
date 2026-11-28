"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { editStudentPlanning, migrateStudentPlanning, persistStudentProfile } from "@/lib/server/student-actions";
import { createInitialPreview, createPreviewOpportunities, getTodayDate } from "./student.data";
import { applyPlanningEdit, planningFields } from "./planning";
import type { Note, PlanningEdit } from "./planning";
import { getApplicationReadiness, isStudentProfile, parsePreviewState } from "./student.logic";
import type { Opportunity, ReadinessResult, ReminderPreferences, StudentPreviewState, StudentProfile } from "./student.types";
import styles from "./student.module.css";

type StudentPreview = Readonly<{
  state: StudentPreviewState;
  opportunities: readonly Opportunity[];
  accountMode: boolean;
  saveProfile: (profile: StudentProfile) => Promise<void>;
  saveReminders: (reminders: ReminderPreferences, clashDays: number) => Promise<boolean>;
  pending: boolean;
  evaluate: (opportunity: Opportunity) => ReadinessResult;
  saveOpportunity: (id: string) => void;
  removeOpportunity: (id: string) => void;
  saveTeamSize: (id: string, count: number) => void;
  toggleDocument: (id: string) => void;
  putNote: (note: Note) => Promise<boolean>;
  deleteNote: (id: string) => Promise<boolean>;
  clearPreview: () => void;
}>;
type PreviewLoadState = Readonly<{ status: "loading" }> | Readonly<{ status: "ready"; data: StudentPreviewState }> | Readonly<{ status: "error"; message: string }>;
type AccountWorkspace = Readonly<{ legacyStorageKey: string; initial: StudentPreviewState; opportunities: readonly Opportunity[]; evaluations: Readonly<Record<string, ReadinessResult>> }>;
const previewKey: string = "match.student-preview.v1";
const StudentPreviewContext = createContext<StudentPreview | null>(null);

export function StudentPreviewProvider({ children, account }: Readonly<{ children: ReactNode; account: AccountWorkspace | null }>): ReactElement {
  const router = useRouter();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [loadState, setLoadState] = useState<PreviewLoadState>(account ? { status: "ready", data: account.initial } : { status: "loading" });
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    try {
      if (account) {
        const legacy = localStorage.getItem(account.legacyStorageKey);
        if (legacy) {
          void migrateStudentPlanning(legacy).then((result) => {
            if (result) localStorage.removeItem(account.legacyStorageKey);
            if (active && result) setLoadState({ status: "ready", data: { ...account.initial, ...result } });
          }).catch(() => { if (active) setStorageError("Previous browser data could not be imported."); });
        }
        return () => { active = false; };
      }
      const stored = localStorage.getItem(previewKey);
      setLoadState({ status: "ready", data: stored ? parsePreviewState(JSON.parse(stored)) : createInitialPreview(getTodayDate()) });
    } catch (error: unknown) {
      if (account) return;
      if (!(error instanceof SyntaxError || error instanceof TypeError || error instanceof DOMException)) throw error;
      console.error("Could not load student preview", error);
      setLoadState({ status: "error", message: "Your saved preview could not be loaded. Check browser storage permissions, or reset this preview." });
    }
  }, [account]);

  function clearPreview(): void {
    localStorage.removeItem(previewKey);
    setStorageError(null);
    setLoadState({ status: "ready", data: account?.initial ?? createInitialPreview(getTodayDate()) });
  }

  if (loadState.status === "loading") return <main className={styles.loading} role="status">Opening your MATCH workspace…</main>;
  if (loadState.status === "error") return <main className={styles.loading}><p role="alert">{loadState.message}</p><button type="button" onClick={clearPreview}>Reset preview data</button></main>;

  const state: StudentPreviewState = loadState.data;
  const opportunities: readonly Opportunity[] = account?.opportunities ?? createPreviewOpportunities(state.anchorDate);

  function commit(nextState: StudentPreviewState): void {
    try {
      localStorage.setItem(previewKey, JSON.stringify(nextState));
    } catch (error: unknown) {
      if (!(error instanceof DOMException)) throw error;
      console.error("Could not save student preview", error);
      setStorageError("Changes could not be saved. Check your browser storage permissions and try again.");
      throw error;
    }
    setStorageError(null);
    setLoadState({ status: "ready", data: nextState });
  }

  async function saveProfile(profile: StudentProfile): Promise<void> {
    if (!isStudentProfile(profile)) throw new TypeError("Please complete all required profile fields with valid values.");
    if (account) {
      const error = await persistStudentProfile(profile);
      if (error) {
        const failure = new Error(error);
        failure.name = "ProfileSaveError";
        throw failure;
      }
      setLoadState((current) => current.status === "ready" ? { status: "ready", data: { ...current.data, profile } } : current);
      router.refresh();
    } else {
      commit({ ...state, profile });
    }
  }
  async function edit(edit: PlanningEdit): Promise<boolean> {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    setStorageError(null);
    try {
      const result = account ? await editStudentPlanning(edit) : applyPlanningEdit(planningFields(state), edit, opportunities);
      if (!result) throw new Error("The change is unavailable. Refresh the page and try again.");
      if (account) {
        setLoadState((current) => current.status === "ready" ? { status: "ready", data: { ...current.data, ...result } } : current);
        if (edit.kind === "team" || edit.kind === "document") router.refresh();
      } else commit({ ...state, ...result });
      return true;
    } catch (error) {
      console.error("Could not save planning change", error);
      setStorageError("Changes could not be saved. Refresh the page and try again.");
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return <StudentPreviewContext.Provider value={{
    evaluate: (opportunity) => account?.evaluations[opportunity.id] ?? getApplicationReadiness(opportunity, state, getTodayDate()),
    state, opportunities, accountMode: account !== null, pending, saveProfile, clearPreview,
    saveReminders: (reminders, clashDays) => edit({ kind: "preferences", reminders, clashDays }),
    saveOpportunity: (id) => { void edit({ kind: "save", id }); },
    removeOpportunity: (id) => { void edit({ kind: "remove", id }); },
    saveTeamSize: (id, count) => { void edit({ kind: "team", id, count }); },
    toggleDocument: (id) => { void edit({ kind: "document", id, ready: !state.readyDocumentIds.includes(id) }); },
    putNote: (note) => edit({ kind: "put-note", note }),
    deleteNote: (id) => edit({ kind: "delete-note", id }),
  }}>
    {storageError && <div className={styles.storageError} role="alert">{storageError}</div>}
    {children}
  </StudentPreviewContext.Provider>;
}

export function useStudentPreview(): StudentPreview {
  const context: StudentPreview | null = useContext(StudentPreviewContext);
  if (context === null) throw new Error("Student views must be rendered inside StudentPreviewProvider.");
  return context;
}
