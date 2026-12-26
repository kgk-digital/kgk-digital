import "server-only";
import { toBerlinLocal } from "@/domain/events/berlinTime";
import { createClient } from "@/lib/supabase/server";
import type { EventInput, EventStatus, EventValues } from "@/services/events/eventForm";

// Events as the board manages them (card #89), with the board member's own
// session: the policies of the table decide (every board role).
// Errors keep only the Postgres code and message, never the data.

type DbError = { code: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code} ${error.message}`);
}

// A to-one relation: an object, or an array in older types.
function one<T>(relation: unknown): T | null {
  return ((Array.isArray(relation) ? relation[0] : relation) as T | undefined) ?? null;
}
const code = (relation: unknown) => one<{ code: string }>(relation)?.code ?? "";

export async function canManageEvents(): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("has_board_access");
  if (error) fail("has_board_access", error);
  return data === true;
}

export type BoardEvent = {
  id: string;
  title: string; // German, always there
  startsAt: string;
  status: EventStatus;
  isPublic: boolean;
  capacity: number | null;
  taken: number;
};

// Newest first.
export async function listBoardEvents(): Promise<BoardEvent[]> {
  const supabase = await createClient();
  const [events, counts] = await Promise.all([
    supabase
      .from("events")
      .select("id, title_de, starts_at, is_public, capacity, event_statuses(code)")
      .order("starts_at", { ascending: false }),
    supabase.rpc("event_registration_counts"),
  ]);
  if (events.error) fail("events select", events.error);
  if (counts.error) fail("event_registration_counts", counts.error);
  const taken = new Map((counts.data as { event_id: string; taken: number }[]).map((row) => [row.event_id, row.taken]));
  return events.data.map((row) => ({
    id: row.id,
    title: row.title_de,
    startsAt: row.starts_at,
    status: code(row.event_statuses) as EventStatus,
    isPublic: row.is_public,
    capacity: row.capacity,
    taken: taken.get(row.id) ?? 0,
  }));
}

// One event as values of the form, or null.
export async function getEventValues(id: string): Promise<EventValues | null> {
  const { data, error } = await (await createClient())
    .from("events")
    .select("*, event_categories(code), event_statuses(code)")
    .eq("id", id)
    .maybeSingle();
  if (error) fail("event select", error);
  if (!data) return null;
  return {
    title_de: data.title_de,
    title_fr: data.title_fr ?? "",
    title_en: data.title_en ?? "",
    description_de: data.description_de ?? "",
    description_fr: data.description_fr ?? "",
    description_en: data.description_en ?? "",
    location: data.location ?? "",
    starts_at: toBerlinLocal(new Date(data.starts_at)),
    ends_at: data.ends_at ? toBerlinLocal(new Date(data.ends_at)) : "",
    capacity: data.capacity?.toString() ?? "",
    category: code(data.event_categories),
    status: code(data.event_statuses),
    is_public: data.is_public,
  };
}

export type Participant = { id: string; name: string; email: string; isGuest: boolean; registeredAt: string };

// Those who are coming, in the order of their registration.
export async function getParticipants(eventId: string): Promise<Participant[]> {
  const { data, error } = await (await createClient())
    .from("registrations")
    .select("id, guest_name, guest_email, created_at, members(first_name, last_name, email), registration_statuses!inner(code)")
    .eq("event_id", eventId)
    .in("registration_statuses.code", ["pending", "confirmed"])
    .order("created_at");
  if (error) fail("registrations select", error);
  return data.map((row) => {
    const member = one<{ first_name: string; last_name: string; email: string }>(row.members);
    return {
      id: row.id,
      name: member ? `${member.first_name} ${member.last_name}` : (row.guest_name ?? ""),
      email: member?.email ?? row.guest_email ?? "",
      isGuest: !member,
      registeredAt: row.created_at,
    };
  });
}

// Removes a guest who withdraws (GDPR Art. 7 and 17): name and e-mail are
// deleted and the place is free (remove_guest_registration, card #72). The
// database checks the board role and the second factor.
export async function removeGuest(registrationId: string): Promise<"removed" | "refused"> {
  const { data, error } = await (await createClient()).rpc("remove_guest_registration", {
    p_registration_id: registrationId,
  });
  if (error?.code === "42501") return "refused";
  if (error) fail("remove_guest_registration", error);
  return data === true ? "removed" : "refused";
}

async function idOf(table: "event_categories" | "event_statuses", value: string): Promise<string> {
  const { data, error } = await (await createClient()).from(table).select("id").eq("code", value).single();
  if (error) fail(`${table} lookup`, error);
  return data.id;
}

// Creates the event, or changes it when there is an id. False when the
// database refuses or the event does not exist (any more).
export async function saveEvent(id: string | null, { category, status, ...event }: EventInput): Promise<boolean> {
  const [categoryId, statusId, supabase] = await Promise.all([
    idOf("event_categories", category),
    idOf("event_statuses", status),
    createClient(),
  ]);
  const row = { ...event, category_id: categoryId, status_id: statusId };
  const { data, error } = id
    ? await supabase.from("events").update(row).eq("id", id).select("id")
    : await supabase.from("events").insert(row).select("id");
  if (error?.code === "42501") return false;
  if (error) fail("event save", error);
  return data.length === 1;
}

// An event with participants is cancelled, not deleted: they would never
// learn that it does not take place.
export async function deleteEvent(id: string): Promise<"deleted" | "has_participants" | "refused"> {
  if ((await getParticipants(id)).length > 0) return "has_participants";
  const { data, error } = await (await createClient()).from("events").delete().eq("id", id).select("id");
  if (error) fail("event delete", error);
  return data.length === 1 ? "deleted" : "refused";
}
