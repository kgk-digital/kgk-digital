import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ActivityCategory } from "@/lib/content/types";

// Events as a member sees them (card #83), with their own session: public and
// members' events, and only their own registrations (Row Level Security).

type DbError = { code: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code} ${error.message}`);
}
function code(relation: unknown): string {
  return ((Array.isArray(relation) ? relation[0] : relation) as { code: string } | undefined)?.code ?? "";
}

export type MemberEvent = {
  id: string;
  category: ActivityCategory;
  title: { de: string; fr: string | null; en: string | null };
  startsAt: string;
  location: string | null;
  isPublic: boolean;
  cancelled: boolean;
  placesLeft: number | null; // null = no limit
  registered: boolean;
};

// Events to come, soonest first. A cancelled one only stays in the list for
// those who had signed up: they must see that it does not take place.
export async function getMemberEvents(): Promise<MemberEvent[]> {
  const supabase = await createClient();
  const { data: memberId, error: memberError } = await supabase.rpc("current_member_id");
  if (memberError) fail("current_member_id", memberError);
  if (!memberId) return [];

  const [events, counts, mine] = await Promise.all([
    supabase
      .from("events")
      .select("id, title_de, title_fr, title_en, starts_at, location, is_public, capacity, event_categories(code), event_statuses!inner(code)")
      .in("event_statuses.code", ["published", "cancelled"])
      .gt("starts_at", new Date().toISOString())
      .order("starts_at"),
    supabase.rpc("event_registration_counts"),
    supabase
      .from("registrations")
      .select("event_id, registration_statuses!inner(code)")
      // The sport lead sees every registration: name the own ones.
      .eq("member_id", memberId)
      .in("registration_statuses.code", ["pending", "confirmed"]),
  ]);
  if (events.error) fail("events select", events.error);
  if (counts.error) fail("event_registration_counts", counts.error);
  if (mine.error) fail("registrations select", mine.error);

  const taken = new Map((counts.data as { event_id: string; taken: number }[]).map((row) => [row.event_id, row.taken]));
  const registered = new Set(mine.data.map((row) => row.event_id));
  return events.data
    .map((row) => ({
      id: row.id,
      category: code(row.event_categories) as ActivityCategory,
      title: { de: row.title_de, fr: row.title_fr, en: row.title_en },
      startsAt: row.starts_at,
      location: row.location,
      isPublic: row.is_public,
      cancelled: code(row.event_statuses) === "cancelled",
      placesLeft: row.capacity === null ? null : Math.max(0, row.capacity - (taken.get(row.id) ?? 0)),
      registered: registered.has(row.id),
    }))
    .filter((event) => !event.cancelled || event.registered);
}

export type SignUpResult = "registered" | "not_member" | "not_found" | "closed" | "full";

export async function signUpForEvent(eventId: string): Promise<SignUpResult> {
  const { data, error } = await (await createClient()).rpc("register_for_event", { p_event_id: eventId });
  if (error) fail("register_for_event", error);
  return data as SignUpResult;
}

// False when there was nothing to cancel, or the event has started.
export async function signOffFromEvent(eventId: string): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("cancel_event_registration", { p_event_id: eventId });
  if (error) fail("cancel_event_registration", error);
  return data === true;
}
