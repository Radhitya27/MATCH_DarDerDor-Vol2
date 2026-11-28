import { emailConfigurationStatus } from "@/lib/server/email";
import { hasEmailAccounts } from "@/lib/server/email-accounts";
import { getStudentDatabase, hasStudentDatabase, usesSupabase } from "@/lib/server/student-db";
import { supabaseAuthConfigured } from "@/lib/server/supabase-auth";

export const dynamic = "force-dynamic";

export async function GET() {
  let database = false;
  if (hasStudentDatabase()) {
    try {
      await getStudentDatabase().prepare("SELECT 1 FROM students LIMIT 1").get();
      database = true;
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? error.code : undefined;
      const diagnosis = typeof code === "string" && /^[A-Z0-9_]{2,45}$/.test(code) ? code :
        error instanceof Error && /timeout/i.test(error.message) ? "CONNECTION_TIMEOUT" : "UNKNOWN";
      console.error(`MATCH database health check failed [${diagnosis}].`);
    }
  }

  const authConfigured = database && (!usesSupabase() || supabaseAuthConfigured());
  const emailConfigured = authConfigured && hasEmailAccounts();
  if (authConfigured && !emailConfigured) console.info("MATCH email configuration incomplete", emailConfigurationStatus());
  return Response.json(
    { database, authConfigured, emailConfigured },
    { status: authConfigured ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
