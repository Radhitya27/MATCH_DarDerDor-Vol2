import Link from "next/link";
import { openStudentDemo } from "@/lib/server/demo-actions";
import { Button } from "@/components/ui/Button";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { proposalScholarships } from "@/features/student/official-opportunities";
import { documentLabels } from "@/features/student/student.data";
import { formatDate, getEligibility } from "@/features/student/student.logic";
import type { StudentProfile } from "@/features/student/student.types";
import styles from "@/features/student/student.module.css";

const profile: StudentProfile = {
  fullName: "Alya (fictional)", studyProgram: "Kriya", faculty: "FSRD",
  entryYear: 2022, semester: 5, enrollmentStatus: "active", gpaRange: "3.25-3.49", incomeRange: "",
};

export default function DemoPage() {
  return <div className={styles.shell}>
    <header className={styles.header}><BrandLogo href="/sign-in" /><Link href="/sign-in">Sign in to MATCH</Link></header>
    <main className={`${styles.main} ${styles.contributorMain}`}>
      <h1>Student demo</h1>
      <form action={openStudentDemo}><Button type="submit" variant="primary">Open interactive demo</Button></form>
      <p>{profile.fullName} · {profile.studyProgram} · Semester {profile.semester} · GPA 3.25–3.49. The announcements below are archived.</p>
      {proposalScholarships.map((item) => <article className={styles.surface} key={item.id}>
        <h2>{item.title}</h2><p>Deadline {formatDate(item.deadline)}</p>
        <img className={styles.archivedPoster} src={item.poster} alt={`Poster for ${item.title}`} width={1080} height={540} />
        <div className={styles.tableScroll}><table className={styles.comparisonTable}>
          <thead><tr><th scope="col">Requirement</th><th scope="col">Result</th><th scope="col">Reason</th></tr></thead>
          <tbody>{getEligibility(item, profile).requirements.map((requirement) => <tr key={requirement.label}>
            <th scope="row">{requirement.label}</th><td><StatusBadge status={requirement.status} /></td><td>{requirement.explanation}</td>
          </tr>)}</tbody>
        </table></div>
        <h3>Required documents</h3><ul>{item.documents.map((id) => <li key={id}>{documentLabels[id]}</li>)}</ul>
        {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">Official announcement</a>}
      </article>)}
      <article className={styles.surface}>
        <h2>Beasiswa Seleksi Mandiri ITB 2025</h2>
        <p>Historical admissions example. Review the relevant admission and scholarship route with ITB before using these requirements in a task test.</p>
        <ul>
          <li><a href="https://admission.itb.ac.id/id/seleksi-mandiri" target="_blank" rel="noreferrer">ITB Admissions</a></li>
          <li><a href="https://www.detik.com/edu/seleksi-masuk-pt/d-7911133/itb-buka-beasiswa-bagi-mahasiswa-jalur-sm-itb-2025-ini-persyaratannya" target="_blank" rel="noreferrer">2025 report citing ITB Admissions</a></li>
        </ul>
      </article>
    </main>
  </div>;
}
