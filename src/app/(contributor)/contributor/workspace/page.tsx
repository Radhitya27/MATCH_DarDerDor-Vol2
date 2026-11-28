import Link from "next/link";
import { redirect } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Field";
import { officialOpportunities } from "@/features/student/official-opportunities";
import type { Opportunity } from "@/features/student/student.types";
import { currentStudentId, getContributor } from "@/lib/server/account";
import { decideContributorRequest, publishListing, resolveRequirementReport } from "@/lib/server/contributor-actions";
import { getStudentDatabase } from "@/lib/server/student-db";
import styles from "@/features/student/student.module.css";

export default async function WorkspacePage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const id = await currentStudentId();
  const role = id === null ? null : await getContributor(id);
  if (id === null || !role) redirect("/contributor/sign-in");
  const { q = "", status = "" } = await searchParams;
  const db = getStudentDatabase();
  const rows = await db.prepare("SELECT data, status FROM catalogue WHERE owner_id = ? OR ? = 1 ORDER BY id DESC").all(id, Number(role.admin));
  const entries = rows.map(({ data, status }) => ({ item: JSON.parse(String(data)) as Opportunity, status: String(status) }));
  if (role.admin === 1) {
    entries.push(...officialOpportunities.filter((item) => !entries.some((entry) => entry.item.id === item.id)).map((item) => ({ item, status: "published" })));
  }
  const visible = entries.filter((entry) => (!status || entry.status === status) && `${entry.item.title} ${entry.item.organizer}`.toLowerCase().includes(String(q).toLowerCase()));
  const requests = role.admin === 1 ? await db.prepare("SELECT email, organization, affiliation, proof, status FROM contributor_requests ORDER BY email").all() : [];
  const reports = role.admin === 1 ? await db.prepare("SELECT * FROM requirement_reports WHERE resolved = 0 ORDER BY created_at DESC").all() : [];
  return <>
    <div className={styles.pageHeading}><h1>Manage opportunities</h1><ButtonLink href="/contributor/workspace/edit" variant="primary">Add opportunity</ButtonLink></div>
    <form className={styles.discoveryFilters}>
      <Field name="q" id="workspace-search" label="Search title or organizer" defaultValue={q} />
      <SelectField name="status" id="workspace-status" label="Status" defaultValue={status}>
        <option value="">All</option><option value="draft">Draft</option><option value="pending">Pending verification</option><option value="published">Published</option>
      </SelectField>
      <Button type="submit" variant="secondary">Apply filters</Button>
    </form>
    <div className={styles.deadlineList}>
      {visible.length === 0 && <p>No matching opportunities.</p>}
      {visible.map(({ item, status }) => <article className={styles.surface} key={item.id}>
        <div className={styles.sectionHeading}><div><h2>{item.title}</h2><p>{item.organizer} · {item.deadline}</p></div>
          <span className={styles.badge}>{status === "pending" ? "Pending verification" : status === "published" ? "Published" : "Draft"}</span>
          <ButtonLink href={`/contributor/workspace/edit/${item.id}`} variant="secondary">View / edit</ButtonLink>
        </div>
        {status === "pending" && <form action={publishListing} className={styles.reminderForm}>
          <input type="hidden" name="id" value={item.id} />
          <h3>Verify and publish</h3>
          {item.poster.startsWith("/media/poster/") && <img src={item.poster} width={160} alt="Announcement poster to verify" />}
          {item.sourceUrl && <Link href={item.sourceUrl} target="_blank" rel="noreferrer">Open official source</Link>}
          <label><input type="checkbox" name="source" required /> Source, deadline, and eligibility confirmed</label>
          <label><input type="checkbox" name="poster" required /> Announcement checked against the official source</label>
          <label><input type="checkbox" name="documents" required /> Required documents checked</label>
          <Button type="submit" variant="primary">Publish opportunity</Button>
        </form>}
      </article>)}
    </div>
    {role.admin === 1 && <section className={styles.surface}>
      <h2>Requirement reports</h2>
      {reports.length === 0 && <p>No open reports.</p>}
      {reports.map((report) => <article key={`${report.student_id}-${report.opportunity_id}`}>
        <h3>{entries.find(({ item }) => item.id === report.opportunity_id)?.item.title ?? String(report.opportunity_id)}</h3>
        <p>{String(report.message)}</p>
        <form action={resolveRequirementReport}>
          <input type="hidden" name="student" value={String(report.student_id)} />
          <input type="hidden" name="opportunity" value={String(report.opportunity_id)} />
          <Button type="submit" variant="secondary">Mark resolved</Button>
        </form>
      </article>)}
    </section>}
    {role.admin === 1 && <section className={styles.surface}>
      <h2>Contributor access</h2>
      {requests.length === 0 && <p>No access requests.</p>}
      {requests.map((request) => <article key={String(request.email)}>
        <h3>{String(request.organization)}</h3><p>{String(request.email)} · {String(request.affiliation)} · {String(request.status)}</p>
        <a href={String(request.proof)} target="_blank" rel="noreferrer">Review proof of affiliation</a>
        {request.status === "pending" && <form action={decideContributorRequest} className={styles.formActions}>
          <input type="hidden" name="email" value={String(request.email)} />
          <Button type="submit" name="decision" value="approved" variant="primary">Approve</Button>
          <Button type="submit" name="decision" value="rejected" variant="secondary">Reject</Button>
        </form>}
      </article>)}
    </section>}
  </>;
}
