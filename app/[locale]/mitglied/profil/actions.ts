"use server";

import { refresh } from "next/cache";
import { fieldErrors } from "@/domain/membership/application";
import { profileInput, profileSchema, type ProfileInput } from "@/domain/membership/profile";
import { saveMyProfile } from "@/lib/membership/profile";

export type ProfileState = {
  status: "idle" | "saved" | "invalid" | "error";
  // What the member typed, shown again after an error.
  values?: ProfileInput;
  errors?: Record<string, string>; // codes of JoinPage.errors
  // Counts the answers: the form starts again from the new values.
  version: number;
};

// Saves the member's own profile (card #80). Checked here with Zod, then by
// the database: own record only, and only the fields a member may change.
export async function saveProfile(previous: ProfileState, formData: FormData): Promise<ProfileState> {
  const version = previous.version + 1;
  const values = profileInput(formData);
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return { status: "invalid", values, errors: fieldErrors(parsed.error), version };

  try {
    if (!(await saveMyProfile(parsed.data))) return { status: "error", values, version };
    refresh();
    return { status: "saved", values: parsed.data, version };
  } catch (error) {
    // Only the message: it never contains the member's data.
    console.error("profile not saved", error instanceof Error ? error.message : error);
    return { status: "error", values, version };
  }
}
