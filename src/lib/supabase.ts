import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * The anon key is public by design — it is safe in the browser and every
 * table is guarded by row level security. The service role key never leaves
 * the server (see server/lib/supabaseAdmin.ts).
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
