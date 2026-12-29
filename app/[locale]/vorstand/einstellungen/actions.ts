"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { saveSettings, SETTINGS_TAG } from "@/lib/settings";
import { groupFields, parseSettings, type SettingsError } from "@/services/settings/settingsForm";

export type SettingsState = {
  status: "idle" | "saved" | "invalid" | "forbidden" | "error";
  errors?: Record<string, SettingsError>;
  values?: Record<string, string>;
  version: number; // changes with every answer: the form starts again from `values`
};

const groupSchema = z.enum(["fees", "paypal", "bank", "donations"]);

// Saves one of the settings forms (card #92). The database checks the
// role and the second factor, and writes the history.
export async function saveSettingsGroup(previous: SettingsState, formData: FormData): Promise<SettingsState> {
  const version = previous.version + 1;
  const group = groupSchema.safeParse(formData.get("group"));
  if (!group.success) return { status: "error", version };

  const values = Object.fromEntries(
    groupFields[group.data].map((name) => [name, String(formData.get(name) ?? "").slice(0, 200)]),
  );
  const parsed = parseSettings(group.data, values);
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, values, version };

  try {
    if (!(await saveSettings(parsed.values))) return { status: "forbidden", values, version };
  } catch (error) {
    console.error("settings not saved", error instanceof Error ? error.message : error);
    return { status: "error", values, version };
  }
  // The public pages show the new fees at once, and this page the new history.
  updateTag(SETTINGS_TAG);
  refresh();
  return { status: "saved", version };
}
