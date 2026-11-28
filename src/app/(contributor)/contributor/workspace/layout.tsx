import { connection } from "next/server";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { Button, ButtonLink } from "@/components/ui/Button";
import { currentStudentId, getContributor } from "@/lib/server/account";
import { signOutStudent } from "@/lib/server/student-actions";
import styles from "@/features/student/student.module.css";

export default async function ContributorLayout({ children }: { children: ReactNode }) {
  await connection();
  const id = await currentStudentId();
  if (id === null) redirect("/contributor/sign-in");
  if (!await getContributor(id)) redirect("/home");
  return <div className={styles.shell}>
    <header className={styles.header}>
      <BrandLogo href="/contributor/workspace" />
      <nav className={styles.primaryNavigation} aria-label="Contributor navigation">
        <ButtonLink href="/contributor/workspace" variant="secondary">Manage</ButtonLink>
        <ButtonLink href="/contributor/workspace/edit" variant="secondary">Add</ButtonLink>
      </nav>
      <form action={signOutStudent}><Button type="submit" variant="secondary">Sign out</Button></form>
    </header>
    <main className={`${styles.main} ${styles.contributorMain}`}>{children}</main>
  </div>;
}
