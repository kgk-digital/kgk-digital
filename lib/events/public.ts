import "server-only";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import type { Activity, ActivityCategory } from "@/lib/content/types";
import { env } from "@/lib/env";

// Public events for the website (cards #71 and #89), without a session: Row
// Level Security only gives the public ones.

// Cleared when the board changes an event or someone signs up.
export const EVENTS_TAG = "events";

// Every public event that takes or took place, earliest first. Empty when the
// database does not answer (also during the build in CI, which has none): the
// pages stay up and try again a minute later.
export async function getPublicEvents(): Promise<Activity[]> {
  "use cache";
  cacheTag(EVENTS_TAG);
  cacheLife("minutes"); // stale 5 minutes: stays in the App Shell (card #122)

  const supabase = createAnonClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const [events, counts] = await Promise.all([
    supabase
      .from("events")
      .select(
        "id, title_de, title_fr, title_en, description_de, description_fr, description_en, location, starts_at, capacity, event_categories!inner(code), event_statuses!inner(code)",
      )
      .eq("is_public", true)
      .in("event_statuses.code", ["published", "completed"])
      .order("starts_at"),
    supabase.rpc("event_registration_counts"),
  ]);
  const error = events.error ?? counts.error;
  if (error || !events.data) {
    console.error("public events not available", error?.message);
    return [];
  }

  const taken = new Map((counts.data as { event_id: string; taken: number }[]).map((row) => [row.event_id, row.taken]));
  return events.data.map((row) => {
    const category = (Array.isArray(row.event_categories) ? row.event_categories[0] : row.event_categories) as { code: string };
    const place = row.location ?? "";
    // Only German is required: it stands in for a missing translation.
    return {
      id: row.id,
      category: category.code as ActivityCategory,
      title: { de: row.title_de, fr: row.title_fr ?? row.title_de, en: row.title_en ?? row.title_de },
      description: {
        de: row.description_de ?? "",
        fr: row.description_fr ?? row.description_de ?? "",
        en: row.description_en ?? row.description_de ?? "",
      },
      startsAt: row.starts_at,
      place: { de: place, fr: place, en: place },
      capacity: row.capacity,
      registrations: taken.get(row.id) ?? 0,
      isPublic: true,
    };
  });
}
