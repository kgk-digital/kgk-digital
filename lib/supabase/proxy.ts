import { createServerClient } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";

// Session check for proxy.ts (card #66).
// Reads the Supabase session from the request cookies, refreshes it when the
// access token has expired, and writes the new cookies on `response`.
// Returns the verified claims of the access token (null when nobody is signed in)
// and the assurance level the user can reach: "aal2" once they have a verified
// TOTP factor (board members, 2FA).
export async function updateSession(request: NextRequest, response: NextResponse) {
  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        }
        // No-cache headers: a CDN must never serve one visitor's session to another.
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // getClaims() checks the token signature (never trust the cookie as is).
  // Do not run any code between createServerClient and this call.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims ?? null;
  if (!claims) return { claims, nextLevel: null };

  // Reads the factors stored with the session: no extra network call.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return { claims, nextLevel: aal?.nextLevel ?? null };
}
