import { getTodayDate } from "./student.data";
import { isOpenOpportunity } from "./student.logic";
import type { Opportunity, ReminderPreferences, StudentPreviewState } from "./student.types";

export type Note = Readonly<{ id: string; text: string; ready: boolean }>;
export type Planning = Pick<StudentPreviewState, "reminders" | "savedIds" | "readyDocumentIds" | "notes" | "teamSizes"> & {
  clashDays?: number;
  noteItems?: readonly Note[];
};

export type PlanningEdit =
  | { kind: "save" | "remove"; id: string }
  | { kind: "document"; id: string; ready: boolean }
  | { kind: "team"; id: string; count: number }
  | { kind: "preferences"; reminders: ReminderPreferences; clashDays: number }
  | { kind: "put-note"; note: Note }
  | { kind: "delete-note"; id: string };

export function planningFields(state: Planning): Planning {
  const { reminders, savedIds, readyDocumentIds, notes, teamSizes, clashDays, noteItems } = state;
  return { reminders, savedIds, readyDocumentIds, notes, teamSizes, clashDays, noteItems };
}

export function applyPlanningEdit(state: Planning, edit: PlanningEdit, opportunities: readonly Opportunity[]): Planning | null {
  if (!edit || typeof edit !== "object") return null;
  switch (edit.kind) {
    case "save": {
      const item = opportunities.find((entry) => entry.id === edit.id);
      if (!item || !isOpenOpportunity(item, getTodayDate())) return null;
      return { ...state, savedIds: [...new Set([...state.savedIds, edit.id])] };
    }
    case "remove":
      if (typeof edit.id !== "string") return null;
      return { ...state, savedIds: state.savedIds.filter((id) => id !== edit.id) };
    case "document":
      if (typeof edit.ready !== "boolean" || !opportunities.some((item) => item.documents.includes(edit.id))) return null;
      return { ...state, readyDocumentIds: edit.ready ? [...new Set([...state.readyDocumentIds, edit.id])] : state.readyDocumentIds.filter((id) => id !== edit.id) };
    case "team":
      if (!Number.isInteger(edit.count) || edit.count < 0 || edit.count > 50 || !opportunities.some((item) => item.id === edit.id && item.teamRequirement)) return null;
      return { ...state, teamSizes: { ...state.teamSizes, [edit.id]: edit.count } };
    case "preferences": {
      const settings = edit.reminders;
      if (!settings || !Number.isInteger(edit.clashDays) || edit.clashDays < 1 || edit.clashDays > 14
        || typeof settings.sevenDays !== "boolean" || typeof settings.threeDays !== "boolean" || typeof settings.oneDay !== "boolean") return null;
      const { sevenDays, threeDays, oneDay } = settings;
      return { ...state, reminders: { sevenDays, threeDays, oneDay }, clashDays: edit.clashDays };
    }
    case "put-note": {
      if (!edit.note) return null;
      const { id, text, ready } = edit.note;
      if (typeof id !== "string" || !/^[a-z0-9-]{1,40}$/i.test(id) || typeof text !== "string" || !text.trim() || text.length > 500 || typeof ready !== "boolean") return null;
      const items = state.noteItems ?? [];
      if (items.some((item) => item.id === id)) return { ...state, noteItems: items.map((item) => item.id === id ? { id, text: text.trim(), ready } : item) };
      return items.length < 100 ? { ...state, noteItems: [...items, { id, text: text.trim(), ready }] } : null;
    }
    case "delete-note":
      if (typeof edit.id !== "string") return null;
      return { ...state, noteItems: state.noteItems?.filter((item) => item.id !== edit.id) };
    default:
      return null;
  }
}
