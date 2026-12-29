import type { APIRequestContext } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Direct access to the LOCAL database for the end-to-end tests: prepare data
// (an event with few places) and check what the journeys saved. It uses the
// secret key of the local Supabase, written by `npm run db:env`.

let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured: run npm run db:start, then npm run db:env.");
  }
  // Safety net: these tests create and delete rows. Never against a hosted project.
  const host = new URL(url).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(`The end-to-end tests only run against the local Supabase, not ${host}.`);
  }

  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

// Unique address per run, on a domain that cannot receive e-mail.
export function testEmail(prefix: string): string {
  return `${prefix}.${Date.now()}@e2e.kgk.test`;
}

// The public forms allow a few attempts per IP address and hour (card #119).
// Every run comes from the same address: start each journey from zero.
export async function resetFormLimits(): Promise<void> {
  const { error } = await db().from("form_attempts").delete().gte("id", 0);
  if (error) throw error;
}

// Date "years" years before today, as the date field expects it (YYYY-MM-DD).
// Counted from today in Berlin, like the form: between midnight in Berlin and
// midnight UTC the UTC date is still yesterday.
export function birthDateYearsAgo(years: number, extraDays = 0): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCFullYear(date.getUTCFullYear() - years);
  date.setUTCDate(date.getUTCDate() + extraDays);
  return date.toISOString().slice(0, 10);
}

export async function createPublicEvent(title: string, capacity: number): Promise<string> {
  const startsAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  startsAt.setUTCHours(16, 0, 0, 0);

  const [{ data: category }, { data: status }] = await Promise.all([
    db().from("event_categories").select("id").eq("code", "culture").single(),
    db().from("event_statuses").select("id").eq("code", "published").single(),
  ]);
  if (!category || !status) throw new Error("Reference data missing: run npm run db:reset.");

  const { data, error } = await db()
    .from("events")
    .insert({
      category_id: category.id,
      status_id: status.id,
      title_de: title,
      title_fr: title,
      title_en: title,
      description_de: "Veranstaltung der End-to-End-Tests.",
      location: "Kaiserslautern",
      starts_at: startsAt.toISOString(),
      is_public: true,
      capacity,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function deleteEvent(id: string): Promise<void> {
  // The registrations go with it (on delete cascade).
  await db().from("events").delete().eq("id", id);
}

export async function guestRegistrations(eventId: string) {
  const { data, error } = await db()
    .from("registrations")
    .select("guest_name, guest_email")
    .eq("event_id", eventId)
    .is("member_id", null);
  if (error) throw error;
  return data;
}

export async function deleteMembersByEmail(emails: string[]): Promise<void> {
  if (emails.length > 0) await db().from("members").delete().in("email", emails);
}

// The public pages keep the events in the Next.js cache ("use cache", stale
// 5 minutes). Rows written here, outside the app, are not seen until then.
// In `next dev`, a request with "Cache-Control: no-cache" (like a hard reload)
// computes the cached data again and stores the fresh result for the next visits.
export async function refreshCachedPage(request: APIRequestContext, path: string): Promise<void> {
  const response = await request.get(path, { headers: { "cache-control": "no-cache" } });
  if (!response.ok()) throw new Error(`Refreshing ${path} failed: HTTP ${response.status()}`);
}
