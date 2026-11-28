import { createClient } from "@supabase/supabase-js";

export function supabaseAuthConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function supabaseAdmin() {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error("Configure Supabase Auth before enabling hosted accounts.");
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).auth;
}

export async function verifySupabasePassword(email: string, password: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin().signInWithPassword({ email, password });
  return error || !data.user.email_confirmed_at ? null : data.user.id;
}
