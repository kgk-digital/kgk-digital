// Validate the public variables before the build: NEXT_PUBLIC_* values are
// frozen into the client bundle at build time, so a missing one must fail here.
import "./lib/env";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { headerMode, securityHeaders } from "./lib/securityHeaders";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Receipts of expense claims (card #130): up to 4 MB, sent through a
    // Server Action. The default is 1 MB.
    serverActions: { bodySizeLimit: "5mb" },
  },
  // Security headers on every response (card #97, lib/securityHeaders.ts).
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders(headerMode(process.env)) }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
