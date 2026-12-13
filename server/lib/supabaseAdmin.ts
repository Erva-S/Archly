import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, has } from "./env.js";

/**
 * Service role client. This module is server-only — the key must never be
 * imported into anything Vite bundles.
 */
export const admin: SupabaseClient | null = has.supabase
  ? createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null;

export function requireAdmin(): SupabaseClient {
  if (!admin) {
    throw new HttpError(
      503,
      "Supabase is not configured on the server. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  return admin;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
