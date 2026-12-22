import createMiddleware from 'next-intl/middleware';
import {NextResponse, type NextRequest} from 'next/server';
import {routing} from './i18n/routing';
import {updateSession} from './lib/supabase/proxy';
import {checkAccess} from './services/auth/secondStep';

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
  const {claims, loadUser} = await updateSession(request, response);

  // 3. Protected page without a valid session: go to the sign-in page.
  if (!match) return response;
  if (!claims) return redirectKeepingCookies(`/${match[1]}/anmelden`, request, response);

  // 4. Second factor (TOTP, specs § 6): signed in with the e-mail link only (aal1)
  //    - the board area always needs the code (aal2);
  //    - a user who has set up 2FA must also enter it for the member area.
  //    The 2FA page sends members without a board role on to /mitglied.
  const access = await checkAccess(match[2] as 'mitglied' | 'vorstand', claims.aal, loadUser);
  if (access === 'signIn') return redirectKeepingCookies(`/${match[1]}/anmelden`, request, response);
  if (access === 'secondStep') return redirectKeepingCookies(`/${match[1]}/zwei-faktor`, request, response);

  return response;
}

function redirectKeepingCookies(path: string, request: NextRequest, response: NextResponse) {
  const redirect = NextResponse.redirect(new URL(path, request.url));
  // Keep the cookies written above (refreshed session, or an expired one being removed).
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
};
