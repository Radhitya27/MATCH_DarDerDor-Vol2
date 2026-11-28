import type { Note } from "./planning";

export type GpaRange = "" | "below-2.75" | "2.75-2.99" | "3.00-3.24" | "3.25-3.49" | "3.50-4.00";
export type IncomeRange = "" | "below-3m" | "3m-5m" | "5m-10m" | "above-10m";
export type StudentProfile = Readonly<{
  fullName: string;
  studyProgram: string;
  faculty: string;
  entryYear: number;
  semester: number;
  enrollmentStatus?: "" | "active" | "inactive";
  gpaRange: GpaRange;
  incomeRange: IncomeRange;
}>;
export type ReminderPreferences = Readonly<{ sevenDays: boolean; threeDays: boolean; oneDay: boolean }>;
export type StudentPreviewState = Readonly<{
  version: 2;
  anchorDate: string;
  profile: StudentProfile;
  reminders: ReminderPreferences;
  savedIds: readonly string[];
  readyDocumentIds: readonly string[];
  notes: string;
  noteItems?: readonly Note[];
  clashDays?: number;
  teamSizes: Readonly<Record<string, number>>;
}>;
export type OpportunityStatus = "open" | "closed" | "results";
export type OfficialRequirement = Readonly<{
  sourceText: string;
  rule: { kind: "gpa"; minimum: number } | { kind: "entry-year"; from: number; through: number } |
    { kind: "semester"; from: number; through: number } |
    { kind: "semester-list"; values: readonly number[] } |
    { kind: "faculty" | "study-program"; values: readonly string[] } |
    { kind: "enrollment"; value: "active" | "inactive" } |
    { kind: "income-below"; maximum: number } |
    { kind: "manual" };
}>;
export type Opportunity = Readonly<{
  id: string;
  title: string;
  organizer: string;
  category: "scholarship" | "competition";
  deadline: string;
  minimumGpa?: number;
  minimumSemester?: number;
  maximumSemester?: number;
  faculties?: readonly string[];
  officialRequirements?: readonly OfficialRequirement[];
  documents: readonly string[];
  customDocumentLabels?: Readonly<Record<string, string>>;
  poster: string;
  description: string;
  listingType: "application" | "results";
  sourceUrl: string | null;
  lastConfirmedAt: string | null;
  teamRequirement: Readonly<{ minimum: number; maximum: number }> | null;
}>;
export type EligibilityStatus = "eligible" | "not-eligible" | "needs-review";
export type RequirementResult = Readonly<{ label: string; profileValue: string; status: "met" | "not-met" | "unknown"; explanation: string }>;
export type EligibilityResult = Readonly<{ status: EligibilityStatus; requirements: readonly RequirementResult[] }>;
export type DocumentProgress = Readonly<{ ready: number; total: number; percent: number }>;
export type ReadinessResult = Readonly<{
  percent: number;
  eligibility: EligibilityResult;
  confirmedRequirements: number;
  documents: DocumentProgress;
  team: RequirementResult | null;
  ready: boolean;
  status: OpportunityStatus;
}>;
export type DeadlineClash = Readonly<{ first: Opportunity; second: Opportunity; daysApart: number; startWith: Opportunity }>;
