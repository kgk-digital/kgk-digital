"use server";

import { refresh, updateTag } from "next/cache";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { canManageEvents, deleteEvent, removeGuest, saveEvent } from "@/lib/events/board";
import { EVENTS_TAG } from "@/lib/events/public";
import { eventTextFields, parseEvent, type EventErrors, type EventValues } from "@/services/events/eventForm";

export type EventState = {
  status: "idle" | "saved" | "invalid" | "forbidden" | "error";
  errors?: EventErrors;
  values?: EventValues;
  version: number; // changes with every answer: the form starts again from `values`
};

const idSchema = z.union([z.uuid(), z.literal("")]);

// Sent by the form: a Server Action cannot read the locale of the URL
// (next-intl's getLocale() fails there).
function formLocale(formData: FormData) {
  const value = String(formData.get("locale") ?? "");
  return hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// Creates or changes an event (card #89). The database checks the role and the
// second factor.
export async function saveEventAction(previous: EventState, formData: FormData): Promise<EventState> {
  const version = previous.version + 1;
  const id = idSchema.safeParse(formData.get("id") ?? "");
  if (!id.success) return { status: "error", version };

  const values = {
    ...Object.fromEntries(eventTextFields.map((name) => [name, String(formData.get(name) ?? "").slice(0, 5000)])),
    is_public: formData.get("is_public") === "on",
  } as EventValues;
  const parsed = parseEvent(values);
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, values, version };

  try {
    if (!(await saveEvent(id.data || null, parsed.event))) return { status: "forbidden", values, version };
  } catch (error) {
    log("event not saved", error);
    return { status: "error", values, version };
  }
  // The public calendar shows the change at once.
  updateTag(EVENTS_TAG);
  if (!id.data) return redirect({ href: "/vorstand/aktivitaeten", locale: formLocale(formData) });
  refresh();
  return { status: "saved", version };
}

export type DeleteState = { status: "idle" | "unconfirmed" | "has_participants" | "refused" | "error" };

export async function deleteEventAction(_previous: DeleteState, formData: FormData): Promise<DeleteState> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { status: "error" };
  if (formData.get("confirm") !== "on") return { status: "unconfirmed" };

  try {
    // Without the role the participants are not visible: never decide on that.
    if (!(await canManageEvents())) return { status: "refused" };
    const result = await deleteEvent(id.data);
    if (result !== "deleted") return { status: result };
  } catch (error) {
    log("event not deleted", error);
    return { status: "error" };
  }
  updateTag(EVENTS_TAG);
  return redirect({ href: "/vorstand/aktivitaeten", locale: formLocale(formData) });
}

export type RemoveGuestState = { status: "idle" | "removed" | "refused" | "error" };

// The board removes a guest's registration (card #72): the guest withdrew the
// consent or cannot come. The place becomes free on the public page at once.
export async function removeGuestAction(_previous: RemoveGuestState, formData: FormData): Promise<RemoveGuestState> {
  const id = z.uuid().safeParse(formData.get("registrationId"));
  if (!id.success) return { status: "error" };

  try {
    const result = await removeGuest(id.data);
    if (result !== "removed") return { status: "refused" };
  } catch (error) {
    log("guest not removed", error);
    return { status: "error" };
  }
  updateTag(EVENTS_TAG);
  refresh();
  return { status: "removed" };
}
