"use server";

import { revalidatePath } from "next/cache";
import { getTodayDate } from "@/features/student/student.data";
import { isOpenOpportunity } from "@/features/student/student.logic";
import { currentStudentId, isContributor } from "./account";
import { getPublishedOpportunities } from "./catalogue";
import { getStudentDatabase, writeTransaction } from "./student-db";

export async function manageTeamConnection(form: FormData): Promise<void> {
  const id = await currentStudentId();
  if (id === null || await isContributor(id)) return;
  const listingId = form.get("listing");
  const intent = form.get("intent");
  const peer = Number(form.get("peer"));
  const db = getStudentDatabase();
  const listing = (await getPublishedOpportunities()).find((item) => item.id === listingId);
  if (!listing || listing.category !== "competition" || !isOpenOpportunity(listing, getTodayDate())) return;
  if (intent === "join") {
    await db.prepare(`
      INSERT INTO teammate_interests
      SELECT ?, ? WHERE EXISTS (SELECT 1 FROM student_profiles WHERE student_id = ?)
      ON CONFLICT DO NOTHING
    `).run(id, listing.id, id);
  } else if (intent === "leave") {
    await writeTransaction(async (db) => {
      await db.prepare("DELETE FROM teammate_interests WHERE student_id = ? AND opportunity_id = ?").run(id, listing.id);
      await db.prepare("DELETE FROM teammate_requests WHERE opportunity_id = ? AND (sender_id = ? OR recipient_id = ?)").run(listing.id, id, id);

    });
  } else if (Number.isSafeInteger(peer) && peer > 0 && peer !== id) {
    if (intent === "connect") {
      await db.prepare(`
        INSERT INTO teammate_requests (sender_id, recipient_id, opportunity_id)
        SELECT ?, ?, ?
        WHERE (SELECT count(*) FROM teammate_interests WHERE opportunity_id = ? AND student_id IN (?, ?)) = 2
          AND NOT EXISTS (SELECT 1 FROM teammate_requests WHERE sender_id = ? AND recipient_id = ? AND opportunity_id = ?)
        ON CONFLICT DO NOTHING
      `).run(id, peer, listing.id, listing.id, id, peer, peer, id, listing.id);
    } else if (intent === "accepted" || intent === "declined") {
      await db.prepare("UPDATE teammate_requests SET status = ? WHERE sender_id = ? AND recipient_id = ? AND opportunity_id = ? AND status = 'pending'")
        .run(intent, peer, id, listing.id);
    }
  }
  revalidatePath("/team");
}
