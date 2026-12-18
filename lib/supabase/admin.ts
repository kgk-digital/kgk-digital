import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";

// Supabase client with the SECRET key (card #66): it ignores Row Level Security.
// Server only, and only for the few things no visitor may do themselves
// (e.g. create the login account of a member). Never return its raw data to
// the browser without filtering it first.
export function createAdminClient() {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, serverEnv.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
