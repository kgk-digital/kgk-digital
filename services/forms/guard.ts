// Protection of the public forms (card #119): a Cloudflare Turnstile check
// against bots, and a limit per IP address against floods. The network and
// the database are passed in, so this file is tested without them.

export type PublicForm = "message" | "membership" | "event";

// Per IP address and hour. A family or an office shares one address: the
// limits leave room for a few real people. "event": a family signs up its
// members one by one for an event (card #72).
export const formLimits: Record<PublicForm, number> = { message: 5, membership: 3, event: 10 };

export type GuardResult = "ok" | "botCheck" | "limited";

export type GuardDeps = {
  // Null when Turnstile is not configured (local development, previews).
  turnstileSecret: string | null;
  verify(secret: string, token: string, ip: string | null): Promise<boolean>;
  // Counts the attempt and says whether it is allowed (database).
  allow(form: PublicForm, ipHash: string, max: number): Promise<boolean>;
  hashIp(ip: string): string;
};

export async function guardPublicForm(
  form: PublicForm,
  token: string,
  ip: string | null,
  deps: GuardDeps,
): Promise<GuardResult> {
  if (deps.turnstileSecret) {
    if (!token || !(await deps.verify(deps.turnstileSecret, token, ip))) return "botCheck";
  }
  // Without an address (local development) there is nothing to count.
  if (ip && !(await deps.allow(form, deps.hashIp(ip), formLimits[form]))) return "limited";
  return "ok";
}

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

// Asks Cloudflare whether the token of the widget is valid. A network error
// counts as "not valid": the visitor can try again.
export async function verifyTurnstile(
  secret: string,
  token: string,
  ip: string | null,
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const response = await fetchFn(SITEVERIFY, { method: "POST", body, signal: AbortSignal.timeout(8000) });
    if (!response.ok) return false;
    const result = (await response.json()) as { success?: unknown };
    return result.success === true;
  } catch {
    return false;
  }
}

// First address of X-Forwarded-For (the visitor; the rest are proxies).
export function clientIp(forwardedFor: string | null, realIp: string | null): string | null {
  const first = forwardedFor?.split(",")[0]?.trim();
  return first || realIp?.trim() || null;
}
