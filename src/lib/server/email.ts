import nodemailer from "nodemailer";

function resendIsConfigured(): boolean {
  return Boolean(process.env.MATCH_RESEND_API_KEY && process.env.MATCH_MAIL_FROM);
}

export function emailConfigurationStatus() {
  const address = process.env.MATCH_GMAIL_ADDRESS?.trim() ?? "";
  const password = process.env.MATCH_GMAIL_APP_PASSWORD?.replace(/\s/g, "") ?? "";
  return {
    originConfigured: Boolean(matchAppOrigin()),
    gmailAddress: !address ? "missing" : /^[a-z0-9.+_-]+@gmail\.com$/i.test(address) ? "valid-format" : "invalid-format",
    gmailAppPassword: !password ? "missing" : /^[a-z0-9]{16}$/i.test(password) ? "valid-format" : "invalid-format",
  };
}

function gmailCredentials() {
  const email = process.env.MATCH_GMAIL_ADDRESS?.trim();
  const password = process.env.MATCH_GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  const status = emailConfigurationStatus();
  return email && password && status.gmailAddress === "valid-format" && status.gmailAppPassword === "valid-format"
    ? { user: email, pass: password }
    : null;
}

export function canSendEmail(): boolean {
  return resendIsConfigured() || Boolean(gmailCredentials());
}

export async function sendMatchEmail(to: string, subject: string, text: string, key: string): Promise<void> {
  if (!resendIsConfigured()) {
    const credentials = gmailCredentials();
    if (!credentials) throw new Error("MATCH email provider is unavailable.");
    const smtp = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: credentials,
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
    });
    try {
      await smtp.sendMail({
        from: { name: "MATCH", address: credentials.user },
        to, subject, text,
        messageId: `<${key}@gmail.com>`,
      });
    } catch (error) {
      const code = error instanceof Error && "code" in error ? error.code : undefined;
      const safeCode = typeof code === "string" && /^[A-Z0-9_]{1,30}$/.test(code) ? ` (${code})` : "";
      throw new Error(`MATCH Gmail SMTP delivery failed${safeCode}.`);
    } finally {
      smtp.close();
    }
    return;
  }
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
