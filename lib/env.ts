import { z } from "zod";

// Public variables: safe in the browser (Row Level Security protects the data).
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().startsWith("sb_publishable_"),
  // Cloudflare Web Analytics (card #93). Optional: without it, no statistics
  // script is loaded (local development, preview deployments).
  NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN: z.string().regex(/^[a-f0-9]{32}$/).optional(),
  // Cloudflare Turnstile widget on the public forms (card #119). Optional, with
  // TURNSTILE_SECRET_KEY: without both, no check (local development).
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(10).optional(),
});

// Next.js only exposes NEXT_PUBLIC_* variables when they are read one by one,
// so we list them explicitly instead of passing the whole process.env.
const result = publicSchema.safeParse({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  // An empty line in .env counts as "not set".
  NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN: process.env.NEXT_PUBLIC_CF_WEB_ANALYTICS_TOKEN || undefined,
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined,
});

if (!result.success) {
  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid public environment variables:\n${issues}\nSee .env.example`);
}

export const env = result.data;
