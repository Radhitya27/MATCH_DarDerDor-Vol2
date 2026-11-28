import { createHash, timingSafeEqual } from "node:crypto";
import { sendDueReminders } from "@/lib/server/reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!secret || !timingSafeEqual(hash(authorization), hash(`Bearer ${secret}`))) {
    return new Response(null, { status: 401 });
  }
  const result = await sendDueReminders();
  return Response.json(result, { status: !result.configured ? 503 : result.failed ? 502 : 200 });
}
