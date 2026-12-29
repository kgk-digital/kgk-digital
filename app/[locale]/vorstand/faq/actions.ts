"use server";

import { refresh, updateTag } from "next/cache";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { deleteFaq, saveFaq } from "@/lib/faq/board";
import { FAQ_TAG } from "@/lib/faq/public";
import { faqTextFields, parseFaq, type FaqErrors, type FaqValues } from "@/services/faq/faqForm";

export type FaqState = {
  status: "idle" | "saved" | "invalid" | "forbidden" | "error";
  errors?: FaqErrors;
  values?: FaqValues;
  version: number; // changes with every answer: the form starts again from `values`
};

const idSchema = z.union([z.uuid(), z.literal("")]);

// Sent by the form: a Server Action cannot read the locale of the URL.
function formLocale(formData: FormData) {
  const value = String(formData.get("locale") ?? "");
  return hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// Creates or changes a question (card #126). The database checks the role and
// the second factor.
export async function saveFaqAction(previous: FaqState, formData: FormData): Promise<FaqState> {
  const version = previous.version + 1;
  const id = idSchema.safeParse(formData.get("id") ?? "");
  if (!id.success) return { status: "error", version };

  const values = {
    ...Object.fromEntries(faqTextFields.map((name) => [name, String(formData.get(name) ?? "").slice(0, 5000)])),
    published: formData.get("published") === "on",
  } as FaqValues;
  const parsed = parseFaq(values);
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors, values, version };

  try {
    if (!(await saveFaq(id.data || null, parsed.entry))) return { status: "forbidden", values, version };
  } catch (error) {
    log("faq not saved", error);
    return { status: "error", values, version };
  }
  // The public page shows the change at once.
  updateTag(FAQ_TAG);
  if (!id.data) return redirect({ href: "/vorstand/faq", locale: formLocale(formData) });
  refresh();
  return { status: "saved", version };
}

export type DeleteFaqState = { status: "idle" | "unconfirmed" | "refused" | "error" };

export async function deleteFaqAction(_previous: DeleteFaqState, formData: FormData): Promise<DeleteFaqState> {
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { status: "error" };
  if (formData.get("confirm") !== "on") return { status: "unconfirmed" };

  try {
    if (!(await deleteFaq(id.data))) return { status: "refused" };
  } catch (error) {
    log("faq not deleted", error);
    return { status: "error" };
  }
  updateTag(FAQ_TAG);
  return redirect({ href: "/vorstand/faq", locale: formLocale(formData) });
}
