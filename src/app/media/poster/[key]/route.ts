import { currentStudentId, getContributor } from "@/lib/server/account";
import { getStudentDatabase, hasStudentDatabase } from "@/lib/server/student-db";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!hasStudentDatabase() || !/^[a-f0-9-]{36}$/.test(key)) return new Response(null, { status: 404 });
  const db = getStudentDatabase();
  const path = `/media/poster/${key}`;
  const published = await db.prepare("SELECT 1 FROM catalogue WHERE json_extract(published_data, '$.poster') = ?").get(path);
  if (!published) {
    const student = await currentStudentId();
    const role = student === null ? null : await getContributor(student);
    if (!role || !await db.prepare("SELECT 1 FROM catalogue WHERE json_extract(data, '$.poster') = ? AND (owner_id = ? OR ? = 1)")
      .get(path, student, Number(role.admin))) return new Response(null, { status: 404 });
  }
  const row = await db.prepare("SELECT content, mime FROM listing_posters WHERE id = ?").get(key);
  if (!(row?.content instanceof Uint8Array || row?.content instanceof ArrayBuffer) || typeof row.mime !== "string") return new Response(null, { status: 404 });
  const buffer = new Uint8Array(row.content);
  return new Response(buffer, { headers: {
    "Content-Type": row.mime,
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": published ? "public, max-age=3600" : "private, no-store",
  } });
}
