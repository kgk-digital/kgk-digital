import "server-only";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { SettingsValue } from "@/services/settings/settingsForm";

// The only place that reads the table settings (specs § 2.2, cards #61 / #92).

// Public values are computed again every minute; saving a setting clears this tag.
export const SETTINGS_TAG = "settings";

const fee = z.object({ amount: z.number().positive() });

const schema = z.object({
  "fee.student": fee,
  "fee.worker": fee,
  "fee.due_date": z.iso.date().nullable(),
  "payment.paypal_me_url": z.string(), // empty = no PayPal
  "payment.bank": z
    .object({ holder: z.string(), bank: z.string(), iban: z.string(), bic: z.string().nullable() })
    .nullable(),
  "payment.reference_template": z.string(),
  // Card #132: what the public donation page shows. Missing before the migration.
  "payment.donations": z.object({ paypal: z.boolean(), bank: z.boolean() }).default({ paypal: false, bank: false }),
});

export type Settings = z.infer<typeof schema>;

// Every setting, read as the signed-in member (Row Level Security). Not cached:
// bank details must never be stale.
export async function getSettings(): Promise<Settings> {
  const { data, error } = await (await createClient()).from("settings").select("key, value");
  if (error) throw new Error(`settings select failed: ${error.code} ${error.message}`);
  return schema.parse(Object.fromEntries(data.map((row) => [row.key, row.value])));
}

const publicFees = schema.pick({ "fee.student": true, "fee.worker": true });

// Fees for the public pages, in euros. Null when the database does not answer
// (also during the build in CI, which has no database).
export async function getPublicFees(): Promise<{ student: number; worker: number } | null> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  // "minutes": stale 5 minutes. Below that, Next.js leaves the value out of the
  // App Shell and the home page is no longer instant (card #122).
  cacheLife("minutes");

  // No session here: a cached value is shared by all visitors.
  const supabase = createAnonClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.from("settings").select("key, value").in("key", ["fee.student", "fee.worker"]);
  const parsed = publicFees.safeParse(Object.fromEntries((data ?? []).map((row) => [row.key, row.value])));
  if (error || !parsed.success) {
    console.error("public fees not available", error?.message ?? "missing keys");
    return null;
  }
  return { student: parsed.data["fee.student"].amount, worker: parsed.data["fee.worker"].amount };
}

// Saves all values or none. Returns false when the database refuses (role or
// second factor missing).
export async function saveSettings(values: Record<string, SettingsValue>): Promise<boolean> {
  const { error } = await (await createClient()).rpc("save_settings", { p_values: values });
  if (error?.code === "42501") return false;
  if (error) throw new Error(`save_settings failed: ${error.code} ${error.message}`);
  return true;
}

export type SettingsChange = { id: string; key: string; at: string; by: string | null };

// Last changes, for the board.
export async function getSettingsHistory(limit: number): Promise<SettingsChange[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settings_history")
    .select("id, changed_at, changed_by, settings(key)")
    .order("changed_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`settings_history select failed: ${error.code} ${error.message}`);

  const actors = [...new Set(data.map((row) => row.changed_by).filter(Boolean))];
  const { data: people, error: peopleError } = await supabase
    .from("members")
    .select("auth_user_id, first_name, last_name")
    .in("auth_user_id", actors);
  if (peopleError) throw new Error(`members select failed: ${peopleError.code} ${peopleError.message}`);
  const names = new Map(people.map((person) => [person.auth_user_id, `${person.first_name} ${person.last_name}`]));

  return data.map((row) => {
    // A to-one relation: an object, or an array in older types.
    const setting = (Array.isArray(row.settings) ? row.settings[0] : row.settings) as { key: string } | null;
    return { id: row.id, key: setting?.key ?? "", at: row.changed_at, by: names.get(row.changed_by) ?? null };
  });
}

// Invitation to the WhatsApp group of the members (client decision of
// 24.12.2026: member area only). Read with the member's session, so Row Level
// Security gives it to signed-in members only. Null when not set or not a
// WhatsApp invitation link.
export async function getMemberGroupLink(): Promise<string | null> {
  const { data, error } = await (await createClient())
    .from("settings")
    .select("value")
    .eq("key", "member.whatsapp_url")
    .maybeSingle();
  if (error) throw new Error(`member.whatsapp_url: ${error.code} ${error.message}`);
  const value = data?.value;
  return typeof value === "string" && /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/.test(value) ? value : null;
}
