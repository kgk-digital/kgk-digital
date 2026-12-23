// HTTP security headers of every page (card #97), set in next.config.ts.
//
// Content Security Policy: the browser only loads scripts, frames and
// connections from the sources listed here. The site itself talks to Supabase
// from the server only, so the browser needs no connection to it.
// Outside sources:
//   - Cloudflare Turnstile (bot check of the public forms, card #119):
//     script and frame on challenges.cloudflare.com
//   - Cloudflare Web Analytics (card #67, production only): script on
//     static.cloudflareinsights.com, reports to cloudflareinsights.com
//
// 'unsafe-inline' for scripts: Next.js writes small inline scripts into every
// page (hydration data). A nonce would remove it, but makes every page dynamic
// and turns off the static App Shell (card #122). The other directives still
// block plugins, foreign frames around the site, forms sent elsewhere and
// connections to unknown servers.

// development: next dev. local: next start on a computer (http, no Vercel).
// preview / production: the Vercel deployments (https).
export type HeaderMode = "development" | "local" | "preview" | "production";

const TURNSTILE = "https://challenges.cloudflare.com";
const ANALYTICS_SCRIPT = "https://static.cloudflareinsights.com";
const ANALYTICS_REPORT = "https://cloudflareinsights.com";
// Comments toolbar that Vercel adds to preview deployments.
const VERCEL_TOOLBAR = "https://vercel.live";

export function contentSecurityPolicy(mode: HeaderMode): string {
  const dev = mode === "development";
  const preview = mode === "preview";

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // React needs eval() in development only (error overlays, fast refresh).
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      TURNSTILE,
      ANALYTICS_SCRIPT,
      ...(dev ? ["'unsafe-eval'"] : []),
      ...(preview ? [VERCEL_TOOLBAR] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'", ...(preview ? [VERCEL_TOOLBAR] : [])],
    // data: for the QR code of the 2FA setup, made by Supabase.
    "img-src": ["'self'", "data:", "blob:", ...(preview ? [VERCEL_TOOLBAR, "https://vercel.com"] : [])],
    "font-src": ["'self'", ...(preview ? [VERCEL_TOOLBAR, "https://assets.vercel.com"] : [])],
    "connect-src": ["'self'", TURNSTILE, ANALYTICS_REPORT, ...(preview ? [VERCEL_TOOLBAR, "wss://ws-us3.pusher.com"] : [])],
    "frame-src": [TURNSTILE, ...(preview ? [VERCEL_TOOLBAR] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    // Nobody may show the site inside a frame (clickjacking).
    "frame-ancestors": ["'none'"],
  };

  const policy = Object.entries(directives).map(([name, sources]) => `${name} ${sources.join(" ")}`);
  // On Vercel only: a computer runs the site over http://localhost.
  if (mode === "preview" || mode === "production") policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

export function securityHeaders(mode: HeaderMode): { key: string; value: string }[] {
  const headers = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(mode) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // The site uses none of these browser features.
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  // HTTPS only, for 2 years. Not on localhost (http). "preload" is a lasting
  // commitment for the whole domain: decide it with the client (card #97).
  if (mode === "production") {
    headers.push({ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" });
  }
  return headers;
}

// Vercel sets VERCEL_ENV ("production" / "preview" / "development").
export function headerMode(env: { NODE_ENV?: string; VERCEL_ENV?: string }): HeaderMode {
  if (env.NODE_ENV !== "production") return "development";
  if (env.VERCEL_ENV === "production") return "production";
  if (env.VERCEL_ENV === "preview") return "preview";
  return "local";
}
