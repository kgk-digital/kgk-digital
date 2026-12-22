import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";
import { hasVerifiedFactor } from "@/services/auth/secondStep";

// The magic link of the e-mail lands here (card #66):
// /<locale>/auth/confirm?token_hash=...&type=email
// verifyOtp() checks the token with Supabase and writes the session cookies.
// The token hash works in any browser (unlike a PKCE code, which only works in
// the browser that asked for the link).
export async function GET(request: NextRequest, { params }: { params: Promise<{ locale: string }> }) {
  const { locale: param } = await params;
  const locale = hasLocale(routing.locales, param) ? param : routing.defaultLocale;
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;

  if (tokenHash && type === "email") {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      // Board members (and anyone who has set up 2FA) go on to the second step.
      const { data: isBoardMember } = await supabase.rpc("is_board_member");
      const has2fa = data.user !== null && hasVerifiedFactor(data.user);
      const next = isBoardMember === true || has2fa ? "zwei-faktor" : "mitglied";
      return NextResponse.redirect(new URL(`/${locale}/${next}`, request.url));
    }
    console.error("auth/confirm: link refused", error.code, error.message);
  }

  // Expired, already used or broken link: back to the sign-in page with a message.
  return NextResponse.redirect(new URL(`/${locale}/anmelden?error=link`, request.url));
}
