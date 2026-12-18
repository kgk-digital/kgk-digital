import { fromBerlinLocal } from "../../domain/events/berlinTime";

// Form of the board to create or change an event (card #89).

// Assemblies have their own page (card #91), so "assembly" is no choice here.
export const eventCategories = ["sport", "culture", "youth", "career", "support"] as const;
export type EventCategory = (typeof eventCategories)[number];

export const eventStatuses = ["draft", "published", "cancelled", "completed"] as const;
export type EventStatus = (typeof eventStatuses)[number];

export const eventTextFields = [
  "title_de", "title_fr", "title_en",
  "description_de", "description_fr", "description_en",
  "location", "starts_at", "ends_at", "capacity", "category", "status",
] as const;
export type EventTextField = (typeof eventTextFields)[number];
export type EventValues = Record<EventTextField, string> & { is_public: boolean };

// Ready for the table events; category and status are still codes.
export type EventInput = {
  category: EventCategory;
  status: EventStatus;
  title_de: string;
  title_fr: string | null;
  title_en: string | null;
  description_de: string | null;
  description_fr: string | null;
  description_en: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string | null;
  is_public: boolean;
  capacity: number | null; // null = no limit
};

export type EventError = "required" | "tooLong" | "date" | "endBeforeStart" | "capacity" | "choice";
export type EventErrors = Partial<Record<EventTextField, EventError>>;

const maxLength: Partial<Record<EventTextField, number>> = {
  title_de: 120, title_fr: 120, title_en: 120, location: 200,
  description_de: 3000, description_fr: 3000, description_en: 3000,
};

export function parseEvent(values: EventValues): { ok: true; event: EventInput } | { ok: false; errors: EventErrors } {
  const errors: EventErrors = {};
  const text = (name: EventTextField) => values[name].trim() || null;

  for (const [name, max] of Object.entries(maxLength) as [EventTextField, number][]) {
    if (values[name].trim().length > max) errors[name] = "tooLong";
  }
  if (!text("title_de")) errors.title_de = "required";

  const category = eventCategories.find((code) => code === values.category);
  if (!category) errors.category = "choice";
  const status = eventStatuses.find((code) => code === values.status);
  if (!status) errors.status = "choice";

  const startsAt = fromBerlinLocal(values.starts_at);
  if (!startsAt) errors.starts_at = values.starts_at ? "date" : "required";
  const endsAt = values.ends_at ? fromBerlinLocal(values.ends_at) : null;
  if (values.ends_at && !endsAt) errors.ends_at = "date";
  else if (startsAt && endsAt && endsAt < startsAt) errors.ends_at = "endBeforeStart";

  const capacity = text("capacity");
  if (capacity && !/^[1-9]\d{0,3}$/.test(capacity)) errors.capacity = "capacity";

  if (Object.keys(errors).length > 0 || !category || !status || !startsAt) return { ok: false, errors };
  return {
    ok: true,
    event: {
      category,
      status,
      title_de: values.title_de.trim(),
      title_fr: text("title_fr"),
      title_en: text("title_en"),
      description_de: text("description_de"),
      description_fr: text("description_fr"),
      description_en: text("description_en"),
      location: text("location"),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt?.toISOString() ?? null,
      is_public: values.is_public,
      capacity: capacity ? Number(capacity) : null,
    },
  };
}
