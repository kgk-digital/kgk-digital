import { fromBerlinLocal } from "../../domain/events/berlinTime";

// Form of the board to plan an assembly (cards #90 and #91).

export const assemblyTypes = ["ordinary", "general", "extraordinary"] as const;
export type AssemblyType = (typeof assemblyTypes)[number];

export const assemblyTextFields = [
  "type", "held_at", "location", "title_de", "title_fr", "title_en", "agenda_de", "agenda_fr", "agenda_en",
] as const;
export type AssemblyTextField = (typeof assemblyTextFields)[number];
export type AssemblyValues = Record<AssemblyTextField, string> & { is_election_or_statutes: boolean };

export type AssemblyInput = {
  type: AssemblyType;
  held_at: string;
  location: string;
  title_de: string;
  title_fr: string | null;
  title_en: string | null;
  agenda_de: string;
  agenda_fr: string | null;
  agenda_en: string | null;
  is_election_or_statutes: boolean;
};

export type AssemblyError = "required" | "tooLong" | "date" | "past" | "choice";
export type AssemblyErrors = Partial<Record<AssemblyTextField, AssemblyError>>;

export function parseAssembly(
  values: AssemblyValues,
  now: Date,
): { ok: true; assembly: AssemblyInput } | { ok: false; errors: AssemblyErrors } {
  const errors: AssemblyErrors = {};
  const text = (name: AssemblyTextField) => values[name].trim() || null;

  for (const name of assemblyTextFields) {
    const max = name.startsWith("agenda") ? 5000 : 200;
    if (values[name].trim().length > max) errors[name] = "tooLong";
  }
  // The invitation needs the place and the agenda (statute § 6.1 e).
  for (const name of ["title_de", "location", "agenda_de"] as const) if (!text(name)) errors[name] = "required";

  const type = assemblyTypes.find((code) => code === values.type);
  if (!type) errors.type = "choice";
  const heldAt = fromBerlinLocal(values.held_at);
  if (!heldAt) errors.held_at = values.held_at ? "date" : "required";
  else if (heldAt <= now) errors.held_at = "past";

  if (Object.keys(errors).length > 0 || !type || !heldAt) return { ok: false, errors };
  return {
    ok: true,
    assembly: {
      type,
      held_at: heldAt.toISOString(),
      location: values.location.trim(),
      title_de: values.title_de.trim(),
      title_fr: text("title_fr"),
      title_en: text("title_en"),
      agenda_de: values.agenda_de.trim(),
      agenda_fr: text("agenda_fr"),
      agenda_en: text("agenda_en"),
      is_election_or_statutes: values.is_election_or_statutes,
    },
  };
}
