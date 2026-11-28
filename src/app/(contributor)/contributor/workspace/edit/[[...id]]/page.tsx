import { notFound, redirect } from "next/navigation";
import { ListingForm } from "@/features/contributor/ListingForm";
import { officialOpportunities } from "@/features/student/official-opportunities";
import type { Opportunity } from "@/features/student/student.types";
import { currentStudentId, getContributor } from "@/lib/server/account";
import { getStudentDatabase } from "@/lib/server/student-db";
import styles from "@/features/student/student.module.css";

export default async function EditListingPage({ params }: { params: Promise<{ id?: string[] }> }) {
  const owner = await currentStudentId();
  const role = owner === null ? null : await getContributor(owner);
  if (owner === null || !role) redirect("/contributor/sign-in");
  const { id } = await params;
  if (id && id.length !== 1) notFound();
  let listing: Opportunity | undefined;
  if (id?.[0]) {
    const row = await getStudentDatabase().prepare("SELECT data FROM catalogue WHERE id = ? AND (owner_id = ? OR ? = 1)")
      .get(id[0], owner, Number(role.admin));
    listing = row ? JSON.parse(String(row.data)) as Opportunity : role.admin === 1 ? officialOpportunities.find((item) => item.id === id[0]) : undefined;
    if (!listing) notFound();
  }
  return <><div className={styles.pageHeading}><h1>{listing ? "Edit opportunity" : "Add opportunity"}</h1></div><ListingForm listing={listing} /></>;
}
