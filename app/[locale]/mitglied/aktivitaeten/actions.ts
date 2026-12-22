"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { signOffFromEvent, signUpForEvent, type SignUpResult } from "@/lib/events/member";
import { EVENTS_TAG } from "@/lib/events/public";

export type SignUpState = { status: "idle" | SignUpResult | "signed_off" | "not_signed_off" | "error" };

const schema = z.object({ eventId: z.uuid(), intent: z.enum(["sign_up", "sign_off"]) });

// Sign up for an event or sign off (card #83). The database knows who asks and
// checks the number of places.
export async function changeSignUp(_previous: SignUpState, formData: FormData): Promise<SignUpState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error" };
  const { eventId, intent } = parsed.data;

  let status: SignUpState["status"];
  try {
    status = intent === "sign_up" ? await signUpForEvent(eventId)
      : (await signOffFromEvent(eventId)) ? "signed_off" : "not_signed_off";
  } catch (error) {
    console.error("event sign-up failed", error instanceof Error ? error.message : error);
    return { status: "error" };
  }
  // Places left: on the public calendar and in this list.
  updateTag(EVENTS_TAG);
  refresh();
  return { status };
}
