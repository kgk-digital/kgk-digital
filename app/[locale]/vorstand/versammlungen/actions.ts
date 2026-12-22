"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import {
  changeAssembly,
  recordAttendance,
  saveAssembly,
  sendInvitation,
  type AttendanceEntry,
  type AttendanceResult,
  type ChangeResult,
  type InvitationResult,
} from "@/lib/assemblies/board";
import { processEmailQueue } from "@/lib/email/queue";
import { assemblyTextFields, parseAssembly, type AssemblyErrors, type AssemblyValues } from "@/services/assemblies/assemblyForm";

// Every function below is checked by the database: role, second factor and the
// rules of the statute (cards #90 and #91).

// Sent by the form: a Server Action cannot read the locale of the URL
// (next-intl's getLocale() fails there).
function formLocale(formData: FormData) {
  const value = String(formData.get("locale") ?? "");
  return hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);
const optionalId = z.union([z.uuid(), z.literal("")]);

export type AssemblyState = {
  status: "idle" | "saved" | "invalid" | "refused" | "error";
  errors?: AssemblyErrors;
  values?: AssemblyValues;
  version: number; // changes with every answer: the form starts again from `values`
};

export async function saveAssemblyAction(previous: AssemblyState, formData: FormData): Promise<AssemblyState> {
  const version = previous.version + 1;
  const id = optionalId.safeParse(formData.get("id") ?? "");
  const repeatsId = optionalId.safeParse(formData.get("repeatsId") ?? "");
  if (!id.success || !repeatsId.success) return { status: "error", version };

  const values = {
    ...Object.fromEntries(assemblyTextFields.map((name) => [name, String(formData.get(name) ?? "").slice(0, 6000)])),
    is_election_or_statutes: formData.get("is_election_or_statutes") === "on",
  } as AssemblyValues;
  const parsed = parseAssembly(values, new Date());
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, values, version };

  let savedId: string | null;
  try {
    savedId = await saveAssembly(id.data || null, parsed.assembly, repeatsId.data || null);
  } catch (error) {
    log("assembly not saved", error);
    return { status: "error", values, version };
  }
  if (!savedId) return { status: "refused", values, version };
  if (!id.data) return redirect({ href: `/vorstand/versammlungen/${savedId}`, locale: formLocale(formData) });
  refresh();
  return { status: "saved", version };
}

export type InvitationState = { status: "idle" | InvitationResult | "error" };

export async function sendInvitationAction(_previous: InvitationState, formData: FormData): Promise<InvitationState> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { status: "error" };
  let status: InvitationResult;
  try {
    status = await sendInvitation(id.data, formData.get("late") === "on");
  } catch (error) {
    log("invitation failed", error);
    return { status: "error" };
  }
  if (status === "sent") {
    // The e-mails leave after the answer: nobody waits for 80 e-mails.
    after(async () => {
      try {
        await processEmailQueue();
      } catch (error) {
        log("email queue failed", error);
      }
    });
  }
  refresh();
  return { status };
}

export type AttendanceState = { status: "idle" | AttendanceResult | "error" };

const entriesSchema = z
  .array(z.object({ member: z.uuid(), status: z.enum(["present", "excused", "absent"]), proxy: z.uuid().nullable() }))
  .min(1)
  .max(2000);

export async function saveAttendanceAction(id: string, entries: AttendanceEntry[]): Promise<AttendanceState> {
  const parsedId = z.uuid().safeParse(id);
  const parsed = entriesSchema.safeParse(entries);
  if (!parsedId.success || !parsed.success) return { status: "error" };
  try {
    const status = await recordAttendance(parsedId.data, parsed.data);
    refresh();
    return { status };
  } catch (error) {
    log("attendance not saved", error);
    return { status: "error" };
  }
}

export type ChangeState = { status: "idle" | ChangeResult | "unconfirmed" | "error" };

export async function changeAssemblyAction(_previous: ChangeState, formData: FormData): Promise<ChangeState> {
  const parsed = z
    .object({ id: z.uuid(), action: z.enum(["close", "reopen", "cancel"]) })
    .safeParse({ id: formData.get("id"), action: formData.get("action") });
  if (!parsed.success) return { status: "error" };
  if (formData.get("confirm") !== "on") return { status: "unconfirmed" };
  try {
    const status = await changeAssembly(parsed.data.id, parsed.data.action);
    refresh();
    return { status };
  } catch (error) {
    log("assembly not changed", error);
    return { status: "error" };
  }
}
