import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { OpportunityChecklist } from "@/features/student/components/OpportunityChecklist";
import { getWorkspaceOpportunities } from "@/lib/server/student-workspace";
import type { Opportunity } from "@/features/student/student.types";

export const metadata: Metadata = { title: "Document checklist" };

export default async function ChecklistPage({ params }: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  const { id } = await params;
  if (!(await getWorkspaceOpportunities()).some((item: Opportunity): boolean => item.id === id && item.listingType === "application")) notFound();
  return <OpportunityChecklist id={id} />;
}
