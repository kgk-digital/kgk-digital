"use server";

import { hasLocale } from "next-intl";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";

export type TotpState = { status: "idle" | "invalid" | "error" };

const codeSchema = z.string().regex(/^\d{6}$/);

// Second step of the sign-in for the board (card #66, specs § 6): checks the
// 6-digit code of the authenticator app. On success Supabase raises the
// session to "aal2" and writes the new session cookies.
export async function verifyTotp(_prev: TotpState, formData: FormData): Promise<TotpState> {
  // Spaces are allowed: some apps show the code as "123 456".
  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  const factorId = String(formData.get("factorId") ?? "");
  // Sent by the form (hidden field): next-intl cannot read the URL in a Server Action.
  const formLocale = String(formData.get("locale") ?? "");
  const locale = hasLocale(routing.locales, formLocale) ? formLocale : routing.defaultLocale;

  if (!codeSchema.safeParse(code).success || !factorId) return { status: "invalid" };

  // Supabase only accepts a factor of the signed-in user: a factorId changed
  // in the form cannot unlock somebody else's account.
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) {
    // Wrong or expired code: mfa_verification_failed, mfa_challenge_expired...
    if (error.code?.startsWith("mfa_")) return { status: "invalid" };
    console.error("2fa: check failed", error.code, error.message);
    return { status: "error" };
  }

  const { data: isBoardMember } = await supabase.rpc("is_board_member");
  redirect({ href: isBoardMember === true ? "/vorstand" : "/mitglied", locale });
  return { status: "idle" };
}
