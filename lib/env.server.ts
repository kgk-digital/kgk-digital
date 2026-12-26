import { z } from "zod";
import "server-only";

// Server-only variables: NEVER import this file from a client component.
// Without the NEXT_PUBLIC_ prefix, Next.js never sends these values to the browser.
const serverSchema = z
  .object({
    SUPABASE_SECRET_KEY: z.string().startsWith("sb_secret_"),
    // E-mails (card #67). Optional: without a key (local development, previews)
    // e-mails are not sent, only counted in the logs.
    RESEND_API_KEY: z.string().startsWith("re_").optional(),
    // Sender, e.g. "KGK e.V. <noreply@mail.kgk-ev.com>". Its domain must be verified at Resend.
    EMAIL_FROM: z.string().min(3).optional(),
    // Cloudflare Turnstile against bots on the public forms (card #119).
    // Optional: without it (local development, previews) there is no check.
    TURNSTILE_SECRET_KEY: z.string().min(10).optional(),
    // Protects the daily jobs of Vercel (card #90). Without it they are refused.
    CRON_SECRET: z.string().min(16).optional(),
  })
  .refine((env) => !env.RESEND_API_KEY || env.EMAIL_FROM, {
    path: ["EMAIL_FROM"],
    message: "required when RESEND_API_KEY is set",
  });

const result = serverSchema.safeParse({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  // An empty line in .env counts as "not set".
  RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
  EMAIL_FROM: process.env.EMAIL_FROM || undefined,
  TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || undefined,
  CRON_SECRET: process.env.CRON_SECRET || undefined,
});

if (!result.success) {
  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid server environment variables:\n${issues}\nSee .env.example`);
}

export const serverEnv = result.data;
