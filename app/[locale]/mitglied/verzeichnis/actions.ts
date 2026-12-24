"use server";

import { refresh } from "next/cache";
import { deleteMyEntry, saveMyEntry } from "@/lib/membership/directory";
import { entryValues, parseEntry, type EntryErrors, type EntryValues } from "@/services/directory/entryForm";

export type EntryState = {
  status: "idle" | "saved" | "removed" | "invalid" | "error";
  errors?: EntryErrors;
  values?: EntryValues;
  version: number; // changes with every answer: the form starts again from `values`
};

const emptyValues: EntryValues = {
  city: "",
  occupation: "",
  canHelpWith: "",
  showEmail: false,
  showPhone: false,
  consent: false,
};

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// Saves or deletes the member's own entry (card #128), from one state so the
// page shows only the answer to the last click. The database checks that it
// is their own entry and that they are a member.
export async function entryAction(previous: EntryState, formData: FormData): Promise<EntryState> {
  const version = previous.version + 1;

  // Withdraws the consent: the entry is deleted at once (GDPR Art. 7 (3)),
  // and the form starts again empty.
  if (formData.get("intent") === "remove") {
    try {
      await deleteMyEntry();
    } catch (error) {
      log("directory entry not deleted", error);
      return { status: "error", values: previous.values, version };
    }
    refresh();
    return { status: "removed", values: emptyValues, version };
  }

  const values = entryValues(formData);
  const parsed = parseEntry(values);
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, values, version };
  try {
    if (!(await saveMyEntry(parsed.entry))) return { status: "error", values, version };
  } catch (error) {
    log("directory entry not saved", error);
    return { status: "error", values, version };
  }
  refresh();
  return { status: "saved", values, version };
}
