"use server";

import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { routing } from "@/i18n/routing";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export type SignInState = { status: "idle" | "sent" | "invalid" | "error" };

const emailSchema = z.email().max(254);

// In a LIKE / ILIKE pattern, % and _ are wildcards: match them literally.
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

// Sends a magic link (card #66, PRD M1: sign-in without a password).
//
// Only members get a link: signups are closed in Supabase (enable_signup = false),
// so the login account of a member is created here, on their first request,
// and linked to their row in members (auth_user_id).
//
// The answer is the same whether the address is known or not ("if this address
// belongs to a member, a link is on its way"): nobody can test which e-mail
// addresses are members.
export async function requestMagicLink(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = emailSchema.safeParse(String(formData.get("email") ?? "").trim());
  if (!parsed.success) return { status: "invalid" };
  const email = parsed.data.toLowerCase();

  const admin = createAdminClient();
  // Applicants still "pending" may sign in on purpose: they follow their
  // application in the member area. Only rejected applications are refused.
  const { data: member, error: memberError } = await admin
    .from("members")
    .select("id, auth_user_id, admission_statuses!inner(code)")
    .ilike("email", escapeLike(email))
    .neq("admission_statuses.code", "rejected")
    .maybeSingle();

  if (memberError) {
    console.error("sign-in: member lookup failed", memberError.message);
    return { status: "error" };
  }
  // Unknown address: same answer as for a member, but no e-mail is sent.
  if (!member) return { status: "sent" };

  if (!member.auth_user_id) {
    const authUserId = await findOrCreateAuthUser(admin, email);
    if (!authUserId) return { status: "error" };
    const { error: linkError } = await admin
      .from("members")
      .update({ auth_user_id: authUserId })
      .eq("id", member.id);
    if (linkError) {
      console.error("sign-in: could not link the login account", linkError.message);
      return { status: "error" };
    }
  }

  // The link brings the member back to this site, in the language they used.
  // Supabase only accepts addresses from its allow-list (Redirect URLs), so a
  // forged Host header cannot send the link to another site.
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  // Sent by the form (hidden field): next-intl cannot read the URL in a Server Action.
  const formLocale = String(formData.get("locale") ?? "");
  const locale = hasLocale(routing.locales, formLocale) ? formLocale : routing.defaultLocale;

  // Plain client without cookies and with the "implicit" flow: the e-mail then
  // contains a token hash that works in ANY browser. The default PKCE flow of
  // the cookie client only works in the browser that asked for the link
  // (members often ask on a computer and open the e-mail on their phone).
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${protocol}://${host}/${locale}/auth/confirm`,
    },
  });
  if (error) {
    // Most often: too many requests for this address (Supabase rate limit).
    console.error("sign-in: magic link not sent", error.message);
    return { status: "error" };
  }

  return { status: "sent" };
}

// Returns the id of the login account for this e-mail, and creates it when needed.
// An earlier attempt may have created the account but failed to link it to the
// member (e.g. network error between the two steps). Supabase then refuses to
// create it again (email_exists): look it up instead, so the member is never
// locked out.
async function findOrCreateAuthUser(
  admin: ReturnType<typeof createAdminClient>,
  email: string,
): Promise<string | null> {
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    // The member proves they own the address by clicking the link.
    email_confirm: true,
  });
  if (created?.user) return created.user.id;

  const { data: existingId, error: lookupError } = await admin.rpc("auth_user_id_by_email", {
    p_email: email,
  });
  if (typeof existingId === "string") return existingId;

  console.error(
    "sign-in: could not create or find the login account",
    createError?.message,
    lookupError?.message,
  );
  return null;
}