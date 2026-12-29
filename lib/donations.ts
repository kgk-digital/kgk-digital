import "server-only";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { SETTINGS_TAG } from "@/lib/settings";

// What the public donation page shows (card #132): only what the treasurer or
// the chair switched on in the settings. Saving the settings clears the tag.

const schema = z.object({
  paypalMeUrl: z.string().nullable(),
  bank: z
    .object({ holder: z.string(), bank: z.string(), iban: z.string(), bic: z.string().nullable() })
    .nullable(),
});
export type DonationDetails = z.infer<typeof schema>;

// Null when the database does not answer (also during the build in CI).
export async function getDonationDetails(): Promise<DonationDetails | null> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("minutes");

  // No session: a cached value is shared by all visitors.
  const supabase = createAnonClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("donation_details");
  const parsed = schema.safeParse(data);
  if (error || !parsed.success) {
    console.error("donation details not available", error?.message ?? "unexpected answer");
    return null;
  }
  return parsed.data;
}
