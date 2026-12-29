// Form of the member's own entry in the directory (card #128).

export type EntryValues = {
  city: string;
  occupation: string;
  canHelpWith: string;
  showEmail: boolean;
  showPhone: boolean;
  consent: boolean;
};

export type Entry = {
  city: string | null;
  occupation: string | null;
  canHelpWith: string | null;
  showEmail: boolean;
  showPhone: boolean;
};

export type EntryError = "tooLong" | "consent";
export type EntryErrors = Partial<Record<"city" | "occupation" | "canHelpWith" | "consent", EntryError>>;

// Same limits as the table.
const maxLength = { city: 80, occupation: 120, canHelpWith: 300 } as const;

export function entryValues(form: FormData): EntryValues {
  const text = (name: string) => String(form.get(name) ?? "").slice(0, 1000);
  return {
    city: text("city"),
    occupation: text("occupation"),
    canHelpWith: text("canHelpWith"),
    showEmail: form.get("showEmail") === "on",
    showPhone: form.get("showPhone") === "on",
    consent: form.get("consent") === "on",
  };
}

// The tick is the consent (GDPR Art. 7): without it, nothing is saved.
export function parseEntry(values: EntryValues): { ok: true; entry: Entry } | { ok: false; errors: EntryErrors } {
  const errors: EntryErrors = {};
  for (const name of ["city", "occupation", "canHelpWith"] as const) {
    if (values[name].trim().length > maxLength[name]) errors[name] = "tooLong";
  }
  if (!values.consent) errors.consent = "consent";
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const text = (value: string) => value.trim() || null;
  return {
    ok: true,
    entry: {
      city: text(values.city),
      occupation: text(values.occupation),
      canHelpWith: text(values.canHelpWith),
      showEmail: values.showEmail,
      showPhone: values.showPhone,
    },
  };
}
