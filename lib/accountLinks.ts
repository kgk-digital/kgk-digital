import "server-only";
import { connection } from "next/server";
import type { AccountLink } from "@/components/layout/navItems";
import { createClient } from "@/lib/supabase/server";

// Which links the header shows (card #121). Display only: the pages check the
// session, the role and the second factor themselves. An error here must not
// take the whole page down, so the visitor then gets the member link only.
export async function getAccountLinks(): Promise<AccountLink[]> {
  // Request data first: reading the session uses the clock, which Next.js
  // refuses while it prerenders the static part of the page.
  await connection();
  const supabase = await createClient();
  // No session cookie: no call to Supabase.
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return ["signIn"];

  const { data: isBoardMember, error } = await supabase.rpc("is_board_member");
  if (error) console.error("header: is_board_member failed", error.code);
  return isBoardMember === true ? ["memberArea", "board"] : ["memberArea"];
}
