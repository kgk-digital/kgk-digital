import { z } from "zod";
import "server-only";

// Server-only variables: NEVER import this file from a client component.
// Without the NEXT_PUBLIC_ prefix, Next.js never sends these values to the browser.
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().startsWith("sb_secret_"),
});

const result = serverSchema.safeParse({
  SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
});

if (!result.success) {
  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid server environment variables:\n${issues}\nSee .env.example`);
}

export const serverEnv = result.data;
