import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { Field, SelectField } from "@/components/ui/Field";
import { TeamView } from "@/features/student/components/PlanningViews";
import { getTodayDate } from "@/features/student/student.data";
import { isOpenOpportunity } from "@/features/student/student.logic";
import { currentStudentId, isContributor } from "@/lib/server/account";
import { getPublishedOpportunities } from "@/lib/server/catalogue";
import { getStudentDatabase } from "@/lib/server/student-db";
import { manageTeamConnection } from "@/lib/server/team-actions";
import styles from "@/features/student/student.module.css";

export const metadata: Metadata = { title: "Find teammates" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ listing?: string; q?: string }> }) {
  const student = await currentStudentId();
  if (student === null || await isContributor(student)) return <TeamView />;
  const filters = await searchParams;
  const query = typeof filters.q === "string" ? filters.q.trim().toLowerCase() : "";
  const competitions = (await getPublishedOpportunities()).filter((item) => item.category === "competition" && isOpenOpportunity(item, getTodayDate()));
  const opportunity = competitions.find((item) => item.id === filters.listing) ?? competitions[0];
  const db = getStudentDatabase();
  const profile = await db.prepare("SELECT 1 FROM student_profiles WHERE student_id = ?").get(student);
  const joined = opportunity && await db.prepare("SELECT 1 FROM teammate_interests WHERE student_id = ? AND opportunity_id = ?").get(student, opportunity.id);
  const peers = joined ? (await db.prepare(`
    SELECT i.student_id AS id, json_extract(p.profile_json, '$.fullName') AS name,
      json_extract(p.profile_json, '$.studyProgram') AS program,
      r.sender_id AS sender, r.status AS status,
      CASE WHEN r.status = 'accepted' THEN a.email END AS contact
    FROM teammate_interests i JOIN student_profiles p ON p.student_id = i.student_id
    JOIN students a ON a.id = i.student_id
    LEFT JOIN teammate_requests r
      ON r.opportunity_id = i.opportunity_id
        AND ((r.sender_id = ? AND r.recipient_id = i.student_id) OR (r.recipient_id = ? AND r.sender_id = i.student_id))
    WHERE i.opportunity_id = ? AND i.student_id <> ? ORDER BY name
  `).all(student, student, opportunity.id, student)).filter((peer) => `${peer.name} ${peer.program}`.toLowerCase().includes(query)) : [];
  return <>
    <div className={styles.pageHeading}><h1>Find teammates</h1></div>
    {opportunity ? <section className={styles.surface}>
      <form className={styles.discoveryFilters}>
        <SelectField id="team-listing" name="listing" label="Competition" defaultValue={opportunity.id}>
          {competitions.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </SelectField>
        <Field id="team-search" name="q" label="Name or study program" defaultValue={query} />
        <Button type="submit" variant="secondary">Search</Button>
      </form>
      <p>Joining shares your name and study program with students interested in this competition. Your email is shared after a connection is accepted.</p>
      {profile ? <form action={manageTeamConnection}><input type="hidden" name="listing" value={opportunity.id} />
        <Button type="submit" name="intent" value={joined ? "leave" : "join"} variant="primary">{joined ? "Leave teammate search" : "Join teammate search"}</Button>
      </form> : <Link href="/profile">Complete your profile to join</Link>}
      {joined && <><h2>Students interested in this competition</h2>
        {peers.length === 0 && <p>No matching students yet.</p>}
        {peers.map((peer) => <article key={String(peer.id)} className={styles.documentRow}>
          <h3>{String(peer.name)}</h3><p>{String(peer.program)}</p>
          {peer.status && <p>Connection: {String(peer.status)}</p>}
          {peer.contact && <a href={`mailto:${peer.contact}`}>Contact teammate</a>}
          {!peer.status || (peer.status === "pending" && peer.sender === peer.id) ? <form action={manageTeamConnection} className={styles.formActions}>
            <input type="hidden" name="listing" value={opportunity.id} /><input type="hidden" name="peer" value={String(peer.id)} />
            {!peer.status ? <Button type="submit" name="intent" value="connect" variant="secondary">Request connection</Button> : <>
              <Button type="submit" name="intent" value="accepted" variant="primary">Accept</Button>
              <Button type="submit" name="intent" value="declined" variant="secondary">Decline</Button>
            </>}
          </form> : null}
        </article>)}
      </>}
    </section> : <section className={styles.emptyState}><p>No open competitions.</p><Link href="/opportunities">Discover opportunities</Link></section>}
  </>;
}
