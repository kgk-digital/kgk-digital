import "server-only";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// Member card with QR code (card #127). The database decides who gets a card
// (active and honorary members) and makes the random token.

export type MemberCard = {
  token: string;
  firstName: string;
  lastName: string;
  fiscalYear: number;
  status: "active" | "honorary";
  memberNumber: string;
};

// The signed-in member's card, or null without one (no member, dormant,
// excluded, applicant). renew: a new token, the old card is invalid.
export async function getMyCard(renew = false): Promise<MemberCard | null> {
  const { data, error } = await (await createClient()).rpc("my_member_card", { p_renew: renew });
  if (error) throw new Error(`my_member_card failed: ${error.code} ${error.message}`);
  const card = data as Partial<MemberCard> | null;
  return card?.token ? (card as MemberCard) : null;
}

export type CardCheck = { valid: false } | { valid: true; firstName: string; fiscalYear: number };

// For the check page, without a session: visitors scan the code too.
export async function checkCard(token: string): Promise<CardCheck> {
  const supabase = createAnonClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("check_member_card", { p_token: token });
  if (error) throw new Error(`check_member_card failed: ${error.code} ${error.message}`);
  return data as CardCheck;
}

// Address in the QR code. Path segment "ausweis" in every language.
export function cardCheckUrl(origin: string, locale: string, token: string): string {
  return `${origin}/${locale}/ausweis/${token}`;
}
