import Script from "next/script";
import { env } from "@/lib/env";

// Visit statistics of the public pages with Cloudflare Web Analytics (card #93,
// PRD: "statistics without cookies"). It sets no cookie and builds no profile,
// so no consent banner is needed. Described in the privacy notice, section 10.
// Loaded only when the token is set (production), after the page is usable.
export function CloudflareAnalytics() {
  const token = env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN;
  if (!token) return null;

  return (
    <Script
      src="https://static.cloudflareinsights.com/beacon.min.js"
      strategy="afterInteractive"
      data-cf-beacon={JSON.stringify({ token })}
    />
  );
}
