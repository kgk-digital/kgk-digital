import createMiddleware from 'next-intl/middleware';
import {NextResponse, type NextRequest} from 'next/server';
import {routing} from './i18n/routing';
import {updateSession} from './lib/supabase/proxy';

const handleI18n = createMiddleware(routing);

// Member area and board area (specs § 4): only for signed-in visitors.
// /de/mitglied, /fr/mitglied/profil, /en/vorstand/... (card #66)
const protectedPath = new RegExp(`^/(${routing.locales.join('|')})/(mitglied|vorstand)(/|$)`);

// Supabase stores the session in cookies named sb-<project>-auth-token(.0, .1...).
const hasSessionCookie = (request: NextRequest) =>
  request.cookies.getAll().some(({name}) => name.startsWith('sb-') && name.includes('-auth-token'));

export default async function proxy(request: NextRequest) {
  // 1. Language: redirects / to /de, sets the language cookie (card #68).
  const response = handleI18n(request);

  const match = request.nextUrl.pathname.match(protectedPath);

  // Public page and nobody signed in: nothing more to do. The public pages
  // stay static and fast, no call to Supabase.
  if (!match && !hasSessionCookie(request)) return response;

  // 2. Session: verify it and refresh it if it has expired.
  const claims = await updateSession(request, response);

  // 3. Protected page without a valid session: go to the sign-in page.
  if (match && !claims) {
    const locale = match[1];
    const signIn = new URL(`/${locale}/anmelden`, request.url);
    const redirect = NextResponse.redirect(signIn);
    // Keep the cookies written above (e.g. an expired session being removed).
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}

export const config = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
};
