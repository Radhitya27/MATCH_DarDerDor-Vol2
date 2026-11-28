import { officialOpportunities } from "./official-opportunities.ts";
import type { GpaRange, IncomeRange, Opportunity, StudentPreviewState } from "./student.types";

export const gpaOptions: readonly Readonly<{ value: GpaRange; label: string }>[] = [
  { value: "", label: "Prefer not to say" },
  { value: "below-2.75", label: "Below 2.75" },
  { value: "2.75-2.99", label: "2.75–2.99" },
  { value: "3.00-3.24", label: "3.00–3.24" },
  { value: "3.25-3.49", label: "3.25–3.49" },
  { value: "3.50-4.00", label: "3.50–4.00" },
];
export const incomeOptions: readonly Readonly<{ value: IncomeRange; label: string }>[] = [
  { value: "", label: "Prefer not to say" },
  { value: "below-3m", label: "Below Rp3,000,000 / month" },
  { value: "3m-5m", label: "Rp3,000,000–Rp5,000,000 / month" },
  { value: "5m-10m", label: "Rp5,000,000–Rp10,000,000 / month" },
  { value: "above-10m", label: "Above Rp10,000,000 / month" },
];
export const documentLabels: Readonly<Record<string, string>> = {
  enrollmentLetter: "Proof of active enrollment",
  badjatexCase: "Badjatex case response and summary video",
  biodata: "Personal biodata",
  portrait: "Recent 3×4 color photo with ITB blazer",
  departmentRecommendation: "Head of study program recommendation",
  gemIncomeEvidence: "SKTM or approved evidence of parental income",
  gemTranscript: "2024/2025 even-semester academic transcript",
  identityCard: "Kartu Tanda Penduduk (KTP)",
  semesterRegistration: "Kartu Studi Mahasiswa (KSM), semester 1 of 2026/2027",
  pipCard: "Kartu Penerima PIP",
  noOtherScholarship: "Letter confirming no other scholarship",
  bankBook: "Bank passbook",
  scholarshipForm: "Scholarship application form",
  signedTranscript: "Academic transcript signed by the study program head",
  familyCard: "Family card (KK)",
  motivationLetter: "Motivation letter",
  transcript: "Academic transcript",
  studentCard: "Student ID card",
  statement: "Personal statement",
  proposal: "Project proposal",
  incomeStatement: "Household income statement",
};

export function getTodayDate(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function shiftDate(date: string, days: number): string {
  const shifted: Date = new Date(`${date}T00:00:00Z`);
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

/** The preview keeps the official catalogue and adds fictional listings for testing. */
export function createPreviewOpportunities(anchorDate: string): readonly Opportunity[] {
  return [
    ...officialOpportunities,
    { id: "campus-merit", title: "Campus Merit Scholarship", organizer: "MATCH sample program", category: "scholarship", deadline: shiftDate(anchorDate, 5), minimumGpa: 3, minimumSemester: 3, maximumSemester: 8, faculties: [], documents: ["transcript", "studentCard", "statement"], poster: "/images/sample-scholarship.svg", description: "An example scholarship for active ITB undergraduates. Use it to explore eligibility, document readiness, and deadline planning.", listingType: "application", sourceUrl: null, lastConfirmedAt: anchorDate, teamRequirement: null },
    { id: "innovation-challenge", title: "Student Innovation Challenge", organizer: "MATCH sample competition", category: "competition", deadline: shiftDate(anchorDate, 7), minimumGpa: 3.4, minimumSemester: 1, maximumSemester: 8, faculties: [], documents: ["studentCard", "proposal"], poster: "/images/sample-competition.svg", description: "A sample team competition for ideas that make campus life better. Save it to plan the documents you need.", listingType: "application", sourceUrl: null, lastConfirmedAt: anchorDate, teamRequirement: { minimum: 3, maximum: 4 } },
    { id: "study-support", title: "Undergraduate Study Support", organizer: "MATCH sample program", category: "scholarship", deadline: shiftDate(anchorDate, 23), minimumGpa: 2.75, minimumSemester: 1, maximumSemester: 10, faculties: [], documents: ["studentCard", "transcript", "incomeStatement"], poster: "/images/sample-scholarship.svg", description: "A fictional study support opportunity, included to demonstrate a longer preparation window and an additional document requirement.", listingType: "application", sourceUrl: null, lastConfirmedAt: anchorDate, teamRequirement: null },
    { id: "research-award", title: "Research Excellence Award", organizer: "MATCH sample program", category: "scholarship", deadline: shiftDate(anchorDate, 18), minimumGpa: 3.5, minimumSemester: 5, maximumSemester: 8, faculties: [], documents: ["transcript", "proposal"], poster: "/images/sample-scholarship.svg", description: "A sample award with a higher GPA requirement. Its eligibility changes when you update the GPA range in your profile.", listingType: "application", sourceUrl: null, lastConfirmedAt: shiftDate(anchorDate, -45), teamRequirement: null },
    { id: "past-program", title: "Previous Semester Scholarship", organizer: "MATCH sample archive", category: "scholarship", deadline: shiftDate(anchorDate, -4), minimumGpa: 3, minimumSemester: 1, maximumSemester: 8, faculties: [], documents: ["transcript", "studentCard"], poster: "/images/sample-scholarship.svg", description: "A closed sample opportunity used to check that closed applications stay out of recommendations.", listingType: "application", sourceUrl: null, lastConfirmedAt: shiftDate(anchorDate, -10), teamRequirement: null },
    { id: "merit-results", title: "Campus Merit — Recipient Announcement", organizer: "MATCH sample announcement", category: "scholarship", deadline: shiftDate(anchorDate, -12), minimumGpa: 3, minimumSemester: 3, maximumSemester: 8, faculties: [], documents: [], poster: "/images/sample-scholarship.svg", description: "A fictional recipient announcement. Results are informational and are not open applications.", listingType: "results", sourceUrl: null, lastConfirmedAt: anchorDate, teamRequirement: null },
  ];
}

export function createInitialPreview(anchorDate: string): StudentPreviewState {
  const year: number = Number(anchorDate.slice(0, 4));
  const month: number = Number(anchorDate.slice(5, 7));
  const academicYear: number = month >= 8 ? year : year - 1;
  return {
    version: 2,
    anchorDate,
    profile: { fullName: "Marvel", studyProgram: "Informatics", faculty: "STEI", entryYear: academicYear - 2, semester: month >= 8 ? 5 : 6, gpaRange: "3.25-3.49", incomeRange: "" },
    reminders: { sevenDays: true, threeDays: true, oneDay: true },
    savedIds: ["campus-merit", "innovation-challenge", "past-program"],
    readyDocumentIds: ["studentCard", "proposal"],
    notes: "",
    teamSizes: {},
  };
}
