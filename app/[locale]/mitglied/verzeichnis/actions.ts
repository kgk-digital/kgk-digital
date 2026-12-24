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

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// Saves the member's own entry (card #128). The database checks that it is
// their own and that they are a member.
export async function saveEntryAction(previous: EntryState, formData: FormData): Promise<EntryState> {
  const version = previous.version + 1;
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
  return { status: "saved", version };
}

// Withdraws the consent: the entry is deleted at once (GDPR Art. 7 (3)).
export async function removeEntryAction(previous: EntryState): Promise<EntryState> {
  const version = previous.version + 1;
  try {
    await deleteMyEntry();
  } catch (error) {
    log("directory entry not deleted", error);
    return { status: "error", version };
  }
  refresh();
  return { status: "removed", version };
}
