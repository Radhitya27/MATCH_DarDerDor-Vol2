import { gpaOptions, incomeOptions } from "./student.data.ts";
import type { DeadlineClash, DocumentProgress, EligibilityResult, GpaRange, Opportunity, OpportunityStatus, ReadinessResult, RequirementResult, StudentPreviewState, StudentProfile } from "./student.types";

const gpaBounds: Readonly<Record<Exclude<GpaRange, "">, readonly [number, number]>> = {
  "below-2.75": [0, 2.74], "2.75-2.99": [2.75, 2.99], "3.00-3.24": [3, 3.24], "3.25-3.49": [3.25, 3.49], "3.50-4.00": [3.5, 4],
};

export function isOpenOpportunity(opportunity: Opportunity, today: string): boolean {
  return getOpportunityStatus(opportunity, today) === "open";
}

export function getOpportunityStatus(opportunity: Opportunity, today: string): OpportunityStatus {
  return opportunity.listingType === "results" ? "results" : opportunity.deadline >= today ? "open" : "closed";
}

export function needsSourceReview(opportunity: Opportunity, today: string): boolean {
  return opportunity.lastConfirmedAt === null || getDaysUntil(today, opportunity.lastConfirmedAt) > 30;
}

function evaluateGpa(profile: StudentProfile, minimum: number, label: string): RequirementResult {
  const bounds = profile.gpaRange === "" ? null : gpaBounds[profile.gpaRange];
  const status = bounds === null ? "unknown" : bounds[0] >= minimum ? "met" : bounds[1] < minimum ? "not-met" : "unknown";
  return {
    label, status,
    profileValue: gpaOptions.find((option) => option.value === profile.gpaRange && option.value !== "")?.label ?? "Not provided",
    explanation: status === "met" ? "Your GPA range meets the minimum." : status === "not-met"
      ? "Your GPA range is below the minimum." : "Your GPA range does not confirm this requirement. Check the exact minimum at the official source.",
  };
}

export function getEligibility(opportunity: Opportunity, profile: StudentProfile): EligibilityResult {
  const requirements: RequirementResult[] = [];
  if (opportunity.officialRequirements) {
    for (const { sourceText, rule } of opportunity.officialRequirements) {
      if (rule.kind === "gpa") {
        requirements.push(evaluateGpa(profile, rule.minimum, sourceText));
      } else if (rule.kind === "entry-year" || rule.kind === "semester") {
        const field = rule.kind === "entry-year" ? "entry year" : "semester";
        const value = rule.kind === "entry-year" ? profile.entryYear : profile.semester;
        const known = value > 0;
        const met = value >= rule.from && value <= rule.through;
        requirements.push({
          label: sourceText, profileValue: known ? String(value) : "Not provided",
          status: known ? met ? "met" : "not-met" : "unknown",
          explanation: known ? met ? `Your ${field} is in the accepted range.` : `Your ${field} is outside the accepted range.` : `Add your ${field} to your profile.`,
        });
      } else if (rule.kind === "semester-list") {
        const known = profile.semester > 0;
        const met = rule.values.includes(profile.semester);
        requirements.push({ label: sourceText, profileValue: known ? String(profile.semester) : "Not provided",
          status: known ? met ? "met" : "not-met" : "unknown", explanation: known ? met ? "Your semester is accepted." : "Your semester is outside the accepted list." : "Add your semester in your profile." });
      } else if (rule.kind === "faculty" || rule.kind === "study-program" || rule.kind === "enrollment") {
        const value = rule.kind === "faculty" ? profile.faculty : rule.kind === "study-program" ? profile.studyProgram : profile.enrollmentStatus ?? "";
        const accepted = rule.kind === "enrollment" ? [rule.value] : rule.values;
        const met = accepted.some((item) => item.trim().toLowerCase() === value.trim().toLowerCase());
        requirements.push({ label: sourceText, profileValue: value || "Not provided", status: value ? met ? "met" : "not-met" : "unknown",
          explanation: value ? met ? "Your profile matches this requirement." : "Your profile is outside the allowed values." : "Complete this field in your profile." });
      } else if (rule.kind === "income-below") {
        const brackets = { "below-3m": [0, 2_999_999], "3m-5m": [3_000_000, 4_999_999], "5m-10m": [5_000_000, 10_000_000], "above-10m": [10_000_001, Infinity] } as const;
        const band = profile.incomeRange ? brackets[profile.incomeRange] : undefined;
        const status = !band ? "unknown" : band[1] < rule.maximum ? "met" : band[0] >= rule.maximum ? "not-met" : "unknown";
        requirements.push({ label: sourceText, profileValue: incomeOptions.find(({ value }) => value === profile.incomeRange)?.label ?? "Not provided",
          status, explanation: status === "unknown" ? "The optional income bracket does not establish the result." : status === "met" ? "Your bracket is below the limit." : "Your bracket is at or above the limit." });
      } else {
        requirements.push({ label: sourceText, profileValue: "Manual review", status: "unknown", explanation: "Check this requirement in the official announcement." });
      }
    }
  } else {
    const { minimumGpa, minimumSemester, maximumSemester, faculties = [] } = opportunity;
    if (minimumGpa !== undefined) requirements.push(evaluateGpa(profile, minimumGpa, `GPA at least ${minimumGpa.toFixed(2)}`));
    if (minimumSemester !== undefined && maximumSemester !== undefined) {
      const inRange = profile.semester >= minimumSemester && profile.semester <= maximumSemester;
      requirements.push({ label: `Semester ${minimumSemester}–${maximumSemester}`, profileValue: String(profile.semester), status: inRange ? "met" : "not-met", explanation: `Your profile lists semester ${profile.semester}.` });
    }
    const status = faculties.length === 0 ? "met" : profile.faculty.trim() === "" ? "unknown" : faculties.includes(profile.faculty) ? "met" : "not-met";
    requirements.push({ label: faculties.length === 0 ? "All faculties and schools" : faculties.join(", "), profileValue: profile.faculty, status, explanation: status === "met" ? "Your faculty meets this requirement." : status === "unknown" ? "Add your faculty to check this requirement." : "Your faculty is outside the accepted list." });
  }
  const status = requirements.some((item) => item.status === "not-met") ? "not-eligible"
    : requirements.length === 0 || requirements.some((item) => item.status === "unknown") ? "needs-review" : "eligible";
  return { status, requirements };
}

export function getDocumentProgress(opportunity: Opportunity, readyDocumentIds: readonly string[]): DocumentProgress {
  const ready: number = opportunity.documents.filter((id: string): boolean => readyDocumentIds.includes(id)).length;
  const total: number = opportunity.documents.length;
  return { ready, total, percent: total === 0 ? 100 : Math.round(ready / total * 100) };
}

export function getTeamRequirement(opportunity: Opportunity, teamSizes: Readonly<Record<string, number>>): RequirementResult | null {
  if (opportunity.teamRequirement === null) return null;
  const count: number | undefined = teamSizes[opportunity.id];
  return {
    label: `${opportunity.teamRequirement.minimum}–${opportunity.teamRequirement.maximum} team members`,
    profileValue: count === undefined || count === 0 ? "Team not formed" : String(count),
    status: count === undefined || count === 0 ? "unknown" : count >= opportunity.teamRequirement.minimum && count <= opportunity.teamRequirement.maximum ? "met" : "not-met",
    explanation: "Based on the team size you entered, including yourself. MATCH has not independently verified membership.",
  };
}

export function getApplicationReadiness(opportunity: Opportunity, state: StudentPreviewState, today: string): ReadinessResult {
  const eligibility: EligibilityResult = getEligibility(opportunity, state.profile);
  const confirmedRequirements: number = eligibility.requirements.filter((item: RequirementResult): boolean => item.status === "met").length;
  const documents: DocumentProgress = getDocumentProgress(opportunity, state.readyDocumentIds);
  const team: RequirementResult | null = getTeamRequirement(opportunity, state.teamSizes);
  const total: number = eligibility.requirements.length + documents.total + (team === null ? 0 : 1);
  const prepared: number = confirmedRequirements + documents.ready + (team?.status === "met" ? 1 : 0);
  const status: OpportunityStatus = getOpportunityStatus(opportunity, today);
  return { percent: total === 0 ? 0 : Math.floor(prepared / total * 100), eligibility, confirmedRequirements, documents, team, status, ready: status === "open" && eligibility.status === "eligible" && documents.percent === 100 && (team === null || team.status === "met") };
}

export function isReadyToSubmit(opportunity: Opportunity, state: StudentPreviewState, today: string): boolean {
  return getApplicationReadiness(opportunity, state, today).ready;
}

export function findDeadlineClashes(opportunities: readonly Opportunity[], readyDocumentIds: readonly string[], today: string, thresholdDays: number): readonly DeadlineClash[] {
  const active: readonly Opportunity[] = opportunities.filter((item: Opportunity): boolean => isOpenOpportunity(item, today)).toSorted((a: Opportunity, b: Opportunity): number => a.deadline.localeCompare(b.deadline));
  return active.flatMap((first: Opportunity, index: number): readonly DeadlineClash[] => active.slice(index + 1).filter((second: Opportunity): boolean => getDaysUntil(second.deadline, first.deadline) <= thresholdDays).map((second: Opportunity): DeadlineClash => {
    const firstProgress: DocumentProgress = getDocumentProgress(first, readyDocumentIds);
    const secondProgress: DocumentProgress = getDocumentProgress(second, readyDocumentIds);
    return { first, second, daysApart: getDaysUntil(second.deadline, first.deadline), startWith: firstProgress.total - firstProgress.ready >= secondProgress.total - secondProgress.ready ? first : second };
  }));
}

export function getDaysUntil(deadline: string, today: string): number {
  return Math.round((Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

export function getInitials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part: string): string => part.charAt(0).toUpperCase()).join("");
}

export function getExpectedSemester(entryYear: number, today: string): number {
  const year: number = Number(today.slice(0, 4));
  const month: number = Number(today.slice(5, 7));
  return ((month >= 8 ? year : year - 1) - entryYear) * 2 + (month >= 8 ? 1 : 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isStudentProfile(value: unknown): value is StudentProfile {
  return isRecord(value) && typeof value.fullName === "string" && value.fullName.trim().length > 0
    && typeof value.studyProgram === "string" && value.studyProgram.trim().length > 0 && typeof value.faculty === "string" && value.faculty.trim().length > 0
    && typeof value.entryYear === "number" && Number.isInteger(value.entryYear) && value.entryYear >= 2000 && value.entryYear <= 2100
    && typeof value.semester === "number" && Number.isInteger(value.semester) && value.semester >= 1 && value.semester <= 14
    && (value.enrollmentStatus === undefined || ["", "active", "inactive"].includes(String(value.enrollmentStatus)))
    && gpaOptions.some((option): boolean => option.value === value.gpaRange) && incomeOptions.some((option): boolean => option.value === value.incomeRange);
}

function hasPreviewFields(value: unknown): value is Omit<StudentPreviewState, "version" | "teamSizes"> & Record<string, unknown> {
  return isRecord(value) && typeof value.anchorDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.anchorDate) && Number.isFinite(Date.parse(value.anchorDate))
    && isStudentProfile(value.profile) && isRecord(value.reminders) && typeof value.reminders.sevenDays === "boolean" && typeof value.reminders.threeDays === "boolean" && typeof value.reminders.oneDay === "boolean"
    && Array.isArray(value.savedIds) && value.savedIds.every((id: unknown): boolean => typeof id === "string")
    && Array.isArray(value.readyDocumentIds) && value.readyDocumentIds.every((id: unknown): boolean => typeof id === "string") && typeof value.notes === "string";
}

export function isPreviewState(value: unknown): value is StudentPreviewState {
  return hasPreviewFields(value) && value.version === 2 && isRecord(value.teamSizes)
    && Object.values(value.teamSizes).every((count: unknown): boolean => typeof count === "number" && Number.isInteger(count) && count >= 0 && count <= 50);
}

/** Upgrades the original local preview without discarding saved profiles, notes, preferences, or document readiness. */
export function parsePreviewState(value: unknown): StudentPreviewState {
  if (isPreviewState(value)) return value;
  if (hasPreviewFields(value) && value.version === 1) return { version: 2, anchorDate: value.anchorDate, profile: value.profile, reminders: value.reminders, savedIds: value.savedIds, readyDocumentIds: value.readyDocumentIds, notes: value.notes, teamSizes: {} };
  throw new TypeError("The saved MATCH preview has an invalid format. Reset preview data to start again.");
}
