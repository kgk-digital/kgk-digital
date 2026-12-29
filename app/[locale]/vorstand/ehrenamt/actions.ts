"use server";

import { refresh } from "next/cache";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { canManageEvents } from "@/lib/events/board";
import { deleteTask, saveTask, setHours } from "@/lib/volunteering/board";
import { parseHours, parseTask, taskTextFields, type TaskErrors, type TaskValues } from "@/services/volunteering/taskForm";

export type TaskState = {
  status: "idle" | "saved" | "invalid" | "forbidden" | "error";
  errors?: TaskErrors;
  values?: TaskValues;
  version: number; // changes with every answer: the form starts again from `values`
};

const idSchema = z.union([z.uuid(), z.literal("")]);

// Sent by the form: a Server Action cannot read the locale of the URL.
function formLocale(formData: FormData) {
  const value = String(formData.get("locale") ?? "");
  return hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// Creates or changes a volunteer task (card #129). The database checks the
// board role and the second factor.
export async function saveTaskAction(previous: TaskState, formData: FormData): Promise<TaskState> {
  const version = previous.version + 1;
  const id = idSchema.safeParse(formData.get("id") ?? "");
  if (!id.success) return { status: "error", version };

  const values = {
    ...Object.fromEntries(taskTextFields.map((name) => [name, String(formData.get(name) ?? "").slice(0, 2000)])),
    cancelled: formData.get("cancelled") === "on",
  } as TaskValues;
  const parsed = parseTask(values);
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, values, version };

  try {
    if (!(await saveTask(id.data || null, parsed.task))) return { status: "forbidden", values, version };
  } catch (error) {
    log("volunteer task not saved", error);
    return { status: "error", values, version };
  }
  if (!id.data) return redirect({ href: "/vorstand/ehrenamt", locale: formLocale(formData) });
  refresh();
  return { status: "saved", version };
}

export type DeleteState = { status: "idle" | "unconfirmed" | "has_helpers" | "refused" | "error" };

export async function deleteTaskAction(_previous: DeleteState, formData: FormData): Promise<DeleteState> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { status: "error" };
  if (formData.get("confirm") !== "on") return { status: "unconfirmed" };

  try {
    // Without the role the helpers are not visible: never decide on that.
    if (!(await canManageEvents())) return { status: "refused" };
    const result = await deleteTask(id.data);
    if (result !== "deleted") return { status: result };
  } catch (error) {
    log("volunteer task not deleted", error);
    return { status: "error" };
  }
  return redirect({ href: "/vorstand/ehrenamt", locale: formLocale(formData) });
}

export type HoursState = { status: "idle" | "saved" | "invalid" | "forbidden" | "error"; version: number };

const hoursSchema = z.object({ taskId: z.uuid(), memberId: z.uuid(), hours: z.string().max(10) });

// Records the hours one helper actually helped (card #129).
export async function saveHoursAction(previous: HoursState, formData: FormData): Promise<HoursState> {
  const version = previous.version + 1;
  const input = hoursSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return { status: "error", version };
  const hours = parseHours(input.data.hours);
  if (!hours.ok) return { status: "invalid", version };

  try {
    if (!(await setHours(input.data.taskId, input.data.memberId, hours.hours))) return { status: "forbidden", version };
  } catch (error) {
    log("volunteer hours not saved", error);
    return { status: "error", version };
  }
  refresh();
  return { status: "saved", version };
}
