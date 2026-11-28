import { officialOpportunities } from "@/features/student/official-opportunities";
import type { Opportunity } from "@/features/student/student.types";
import { getStudentDatabase } from "./student-db";

export async function getPublishedOpportunities(): Promise<readonly Opportunity[]> {
  const rows = await getStudentDatabase().prepare("SELECT published_data AS data FROM catalogue WHERE published_data IS NOT NULL ORDER BY id").all();
  const imported = rows.map(({ data }) => JSON.parse(String(data)) as Opportunity);
  const editedIds = new Set(imported.map((item) => item.id));
  return [...officialOpportunities.filter((item) => !editedIds.has(item.id)), ...imported];
}
