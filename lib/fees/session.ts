import "server-only";
import { createClient } from "@/lib/supabase/server";

export { currentFiscalYear, todayInBerlin } from "./today";

// The member behind the session (card #82). The id comes from the verified
// access token (getClaims), never from the browser. Row Level Security
// (card #62) lets a member read their own record.
export async function getSignedInMemberId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  const { data: member, error } = await supabase
    .from("members")
    .select("id")
    .eq("auth_user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`members lookup failed: ${error.code} ${error.message}`);
  return (member?.id as string | undefined) ?? null;
}
