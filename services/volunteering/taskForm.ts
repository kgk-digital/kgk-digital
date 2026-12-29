import { fromBerlinLocal } from "../../domain/events/berlinTime";

// Form of the board to create or change a volunteer task (card #129).

export const taskTextFields = [
  "title_de", "title_fr", "title_en", "note", "location", "starts_at", "ends_at", "needed", "event_id",
] as const;
export type TaskTextField = (typeof taskTextFields)[number];
export type TaskValues = Record<TaskTextField, string> & { cancelled: boolean };

// Ready for the table volunteer_tasks.
export type TaskInput = {
  title_de: string;
  title_fr: string | null;
  title_en: string | null;
  note: string | null;
  location: string | null;
  starts_at: string;
  ends_at: string;
  needed: number;
  event_id: string | null;
  cancelled: boolean;
};

export type TaskError = "required" | "tooLong" | "date" | "endBeforeStart" | "needed" | "choice";
export type TaskErrors = Partial<Record<TaskTextField, TaskError>>;

const maxLength: Partial<Record<TaskTextField, number>> = {
  title_de: 120, title_fr: 120, title_en: 120, note: 500, location: 200,
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseTask(values: TaskValues): { ok: true; task: TaskInput } | { ok: false; errors: TaskErrors } {
  const errors: TaskErrors = {};
  const text = (name: TaskTextField) => values[name].trim() || null;

  for (const [name, max] of Object.entries(maxLength) as [TaskTextField, number][]) {
    if (values[name].trim().length > max) errors[name] = "tooLong";
  }
  if (!text("title_de")) errors.title_de = "required";

  const startsAt = fromBerlinLocal(values.starts_at);
  if (!startsAt) errors.starts_at = values.starts_at ? "date" : "required";
  const endsAt = fromBerlinLocal(values.ends_at);
  if (!endsAt) errors.ends_at = values.ends_at ? "date" : "required";
  else if (startsAt && endsAt <= startsAt) errors.ends_at = "endBeforeStart";

  const needed = values.needed.trim();
  if (!/^[1-9]\d{0,2}$/.test(needed) || Number(needed) > 500) errors.needed = needed ? "needed" : "required";

  const eventId = text("event_id");
  if (eventId && !uuid.test(eventId)) errors.event_id = "choice";

  if (Object.keys(errors).length > 0 || !startsAt || !endsAt) return { ok: false, errors };
  return {
    ok: true,
    task: {
      title_de: values.title_de.trim(),
      title_fr: text("title_fr"),
      title_en: text("title_en"),
      note: text("note"),
      location: text("location"),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      needed: Number(needed),
      event_id: eventId,
      cancelled: values.cancelled,
    },
  };
}

// Hours the board records for one helper: 0 to 24, steps of a half hour.
// Comma or point. Empty = not recorded yet.
export function parseHours(value: string): { ok: true; hours: number | null } | { ok: false } {
  const text = value.trim().replace(",", ".");
  if (!text) return { ok: true, hours: null };
  if (!/^\d{1,2}(\.\d)?$/.test(text)) return { ok: false };
  const hours = Number(text);
  if (hours > 24 || (hours * 2) % 1 !== 0) return { ok: false };
  return { ok: true, hours };
}

// Hours a task lasts, rounded to the half hour: what the board usually records.
export function taskHours(startsAt: string, endsAt: string): number {
  const hours = (new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 3_600_000;
  return Math.min(24, Math.max(0, Math.round(hours * 2) / 2));
}
