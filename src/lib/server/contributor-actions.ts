"use server";

import { randomUUID, createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { validateProofUrl } from "@/features/auth/auth.validation";
import type { ContributorRequestInput } from "@/features/auth/auth.types";
import { documentLabels, getTodayDate } from "@/features/student/student.data";
import { officialOpportunities } from "@/features/student/official-opportunities";
import type { OfficialRequirement, Opportunity } from "@/features/student/student.types";
import { currentStudentId, getContributor } from "./account";
import { getStudentDatabase, hasStudentDatabase, writeTransaction } from "./student-db";

export async function submitContributorRequest(input: ContributorRequestInput): Promise<boolean> {
  if (!hasStudentDatabase() || !input || typeof input.email !== "string" || typeof input.organization !== "string"
    || typeof input.affiliation !== "string" || typeof input.proofUrl !== "string") return false;
  const email = input.email.trim().toLowerCase();
  const organization = input.organization.trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !organization || organization.length > 160
    || !["student-organization", "study-program-staff", "scholarship-provider", "competition-organizer", "volunteer"].includes(input.affiliation)
    || input.proofUrl.length > 2048) return false;
  let proof: string;
  try { proof = validateProofUrl(input.proofUrl); } catch { return false; }
  await getStudentDatabase().prepare("INSERT INTO contributor_requests (email, organization, affiliation, proof) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING")
    .run(email, organization, input.affiliation, proof);
  return true;
}

export async function decideContributorRequest(form: FormData): Promise<void> {
  const id = await currentStudentId();
  if (id === null || (await getContributor(id))?.admin !== 1) return;
  const email = form.get("email");
  const decision = form.get("decision");
  if (typeof email !== "string" || (decision !== "approved" && decision !== "rejected")) return;
  await getStudentDatabase().prepare("UPDATE contributor_requests SET status = ? WHERE email = ? AND status = 'pending'").run(decision, email);
  revalidatePath("/contributor/workspace");
}

function documentKey(label: string): string {
  const normalized = label.normalize("NFKC").trim().toLowerCase();
  return Object.entries(documentLabels).find(([id, title]) => id.toLowerCase() === normalized || title.toLowerCase() === normalized)?.[0]
    ?? `doc-${createHash("sha256").update(normalized).digest("hex").slice(0, 24)}`;
}

export async function saveListing(form: FormData): Promise<string> {
  const owner = await currentStudentId();
  const role = owner === null ? null : await getContributor(owner);
  if (owner === null || !role) return "Sign in as a contributor.";
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const id = read("id") || randomUUID();
  if (!/^[a-z0-9-]{1,64}$/.test(id)) return "Invalid opportunity identifier.";
  const intent = read("intent");
  const title = read("title"), organizer = read("organizer"), deadline = read("deadline"), category = read("category"), description = read("description");
  const source = read("source");
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(deadline) && Number.isFinite(Date.parse(deadline)) && new Date(deadline).toISOString().slice(0, 10) === deadline;
  if (!title || title.length > 160 || !organizer || organizer.length > 160 || !description || description.length > 2000 || !validDate ||
    (category !== "scholarship" && category !== "competition") || !["draft", "pending"].includes(intent)) return "Check the title, organizer, category, deadline, and description.";
  let sourceUrl: string | null = null;
  if (source) {
    try { sourceUrl = validateProofUrl(source); } catch { return "Enter a valid HTTPS source link."; }
    if (sourceUrl.length > 2048) return "The source link is too long.";
  }
  if (intent === "pending" && !sourceUrl) return "An official source link is required before verification.";
  const minimum = read("minimum"), maximum = read("maximum");
  if ((minimum || maximum) && (category !== "competition" || !/^\d+$/.test(minimum) || !/^\d+$/.test(maximum)
    || Number(minimum) < 1 || Number(maximum) < Number(minimum) || Number(maximum) > 50)) return "Enter a valid team size range.";
  const docs = read("documents").split("\n").map((line) => line.trim()).filter(Boolean);
  const manual = read("requirements").split("\n").map((line) => line.trim()).filter(Boolean);
  if ([docs, manual].some((entries) => entries.length > 30 || entries.some((entry) => entry.length > 250))) return "Use up to 30 short document names or requirements.";
  const rules: OfficialRequirement[] = manual.map((sourceText) => ({ sourceText, rule: { kind: "manual" } }));
  const gpa = read("gpa"), entryFrom = read("entryFrom"), entryThrough = read("entryThrough");
  if (gpa) {
    const threshold = Number(gpa);
    if (!/^\d(?:\.\d{1,2})?$/.test(gpa) || threshold > 4) return "Enter a GPA between 0 and 4.";
    rules.unshift({ sourceText: `Minimum GPA ${threshold.toFixed(2)}`, rule: { kind: "gpa", minimum: threshold } });
  }
  if (entryFrom || entryThrough) {
    const from = Number(entryFrom), through = Number(entryThrough);
    if (!/^\d{4}$/.test(entryFrom) || !/^\d{4}$/.test(entryThrough) || from < 2000 || through < from || through > 2100) return "Enter a valid entry year range.";
    rules.unshift({ sourceText: `Entry year ${from}–${through}`, rule: { kind: "entry-year", from, through } });
  }
  const semesterFrom = read("semesterFrom"), semesterThrough = read("semesterThrough");
  if (semesterFrom || semesterThrough) {
    const from = Number(semesterFrom), through = Number(semesterThrough);
    if (!Number.isInteger(from) || !Number.isInteger(through) || from < 1 || through < from || through > 14) return "Enter a valid semester range.";
    rules.push({ sourceText: `Semester ${from}–${through}`, rule: { kind: "semester", from, through } });
  }
  const exactSemesters = read("exactSemesters");
  if (exactSemesters) {
    const values = [...new Set(exactSemesters.split(",").map((value) => Number(value.trim())))];
    if (values.some((value) => !Number.isInteger(value) || value < 1 || value > 14)) return "Enter valid individual semesters.";
    rules.push({ sourceText: `Accepted semesters: ${values.join(", ")}`, rule: { kind: "semester-list", values } });
  }
  for (const kind of ["faculty", "study-program"] as const) {
    const values = [...new Set(read(kind).split(",").map((item) => item.trim()).filter(Boolean))];
    if (values.some((item) => item.length > 100) || values.length > 30) return "Enter up to 30 short names per accepted list.";
    if (values.length) rules.push({ sourceText: `Accepted ${kind === "faculty" ? "faculties" : "study programs"}: ${values.join(", ")}`, rule: { kind, values } });
  }
  const enrollment = read("enrollment"), income = read("income");
  if (enrollment) {
    if (enrollment !== "active" && enrollment !== "inactive") return "Select a valid enrollment status.";
    rules.push({ sourceText: `Enrollment status: ${enrollment}`, rule: { kind: "enrollment", value: enrollment } });
  }
  if (income) {
    const maximum = Number(income);
    if (!Number.isSafeInteger(maximum) || maximum < 1 || maximum > 1_000_000_000) return "Enter a valid monthly income limit.";
    rules.push({ sourceText: `Monthly household income below Rp${new Intl.NumberFormat("id-ID").format(maximum)}`, rule: { kind: "income-below", maximum } });
  }
  if (!rules.length && intent === "pending") return "Enter at least one eligibility requirement before verification.";
  const db = getStudentDatabase();
  const seed = officialOpportunities.find((item) => item.id === id);
  const existing = await db.prepare("SELECT owner_id, data FROM catalogue WHERE id = ?").get(id);
  if ((seed && role.admin !== 1) || (existing && existing.owner_id !== owner && role.admin !== 1)) return "You do not have access to this opportunity.";
  const previous = existing ? JSON.parse(String(existing.data)) as Opportunity : seed;
  const posterUpload = form.get("poster");
  let image: { id: string; type: string; bytes: Buffer } | null = null;
  if (posterUpload instanceof File && posterUpload.size) {
    if (posterUpload.size > 512 * 1024) return "Choose a poster under 512 KB.";
    const bytes = Buffer.from(await posterUpload.arrayBuffer());
    const hex = bytes.subarray(0, 12).toString("hex");
    const type = hex.startsWith("89504e470d0a1a0a") ? "image/png" :
      hex.startsWith("ffd8ff") ? "image/jpeg" :
      hex.startsWith("52494646") && hex.slice(16) === "57454250" ? "image/webp" : null;
    if (!type) return "Choose a PNG, JPEG, or WebP poster.";
    image = { id: randomUUID(), type, bytes };
  }
  const labels = Object.fromEntries(docs.map((label) => [documentKey(label), label]));
  const listing: Opportunity = {
    id, title, organizer, deadline, description, category, sourceUrl, lastConfirmedAt: null, officialRequirements: rules,
    listingType: "application", teamRequirement: minimum ? { minimum: Number(minimum), maximum: Number(maximum) } : null,
    documents: Object.keys(labels), customDocumentLabels: labels,
    poster: image ? `/media/poster/${image.id}` : previous?.poster ??
      (category === "competition" ? "/images/sample-competition.svg" : "/images/sample-scholarship.svg"),
  };
  const error = await writeTransaction(async (db) => {
    const result = await db.prepare(`
      INSERT INTO catalogue (id, owner_id, data, status, published_data) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET data = excluded.data, status = excluded.status
      WHERE catalogue.owner_id = excluded.owner_id OR ? = 1
    `).run(id, owner, JSON.stringify(listing), intent, seed ? JSON.stringify(seed) : null, role.admin === 1 ? 1 : 0);
    if (!result.changes) {
      return "You do not have access to this opportunity.";
    }
    if (image) await db.prepare("INSERT INTO listing_posters VALUES (?, ?, ?)").run(image.id, image.type, image.bytes);
    if (previous?.poster.startsWith("/media/poster/")) {
      await db.prepare(`
        DELETE FROM listing_posters WHERE id = ? AND NOT EXISTS (
          SELECT 1 FROM catalogue WHERE json_extract(data, '$.poster') = ?
            OR json_extract(published_data, '$.poster') = ?
        )
      `).run(previous.poster.split("/").at(-1) ?? "", previous.poster, previous.poster);
    }

    return null;
  });
  if (error) return error;
  redirect("/contributor/workspace");
}

export async function publishListing(form: FormData): Promise<void> {
  const owner = await currentStudentId();
  if (owner === null || !await getContributor(owner)) return;
  const id = form.get("id");
  if (typeof id !== "string" || ["source", "poster", "documents"].some((name) => form.get(name) !== "on")) return;
  await getStudentDatabase().prepare(`
    UPDATE catalogue SET status = 'published',
      published_data = json_set(data, '$.lastConfirmedAt', ?)
    WHERE id = ? AND status = 'pending' AND json_extract(data, '$.sourceUrl') IS NOT NULL
      AND (owner_id = ? OR EXISTS (SELECT 1 FROM contributor_accounts WHERE student_id = ? AND admin = 1))
  `).run(getTodayDate(), id, owner, owner);
  revalidatePath("/contributor/workspace");
  revalidatePath("/opportunities");
}

export async function resolveRequirementReport(form: FormData): Promise<void> {
  const viewer = await currentStudentId();
  if (viewer === null || (await getContributor(viewer))?.admin !== 1) return;
  const opportunity = form.get("opportunity");
  const student = Number(form.get("student"));
  if (typeof opportunity !== "string" || !Number.isSafeInteger(student)) return;
  await getStudentDatabase().prepare("UPDATE requirement_reports SET resolved = 1 WHERE student_id = ? AND opportunity_id = ?")
    .run(student, opportunity);
  revalidatePath("/contributor/workspace");
}
