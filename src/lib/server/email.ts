export function canSendEmail(): boolean {
  return Boolean(process.env.MATCH_RESEND_API_KEY && process.env.MATCH_MAIL_FROM);
}

export async function sendMatchEmail(to: string, subject: string, text: string, key: string): Promise<void> {
  if (!canSendEmail()) throw new Error("MATCH email provider is unavailable.");
  const response = await fetch(process.env.MATCH_MAIL_API_URL ?? "https://api.resend.com/emails", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Bearer ${process.env.MATCH_RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from: process.env.MATCH_MAIL_FROM, to: [to], subject, text }),
  });
  if (!response.ok) throw new Error(`MATCH email request failed with HTTP ${response.status}.`);
}

export function matchAppOrigin(): string | null {
  const configured = process.env.MATCH_APP_ORIGIN ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);
  if (!configured) return null;
  try {
    const url = new URL(configured);
    return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) ? url.origin : null;
  } catch {
    return null;
  }
}
