"use server";

import { hasLocale } from "next-intl";
import { z } from "zod";
import { emailLocales } from "@/adapters/email/types";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { eraseMember, getErasureCandidate, type ErasureResult } from "@/lib/membership/erasure";

export type EraseState = {
  status: "idle" | "invalid" | "unconfirmed" | "error" | ErasureResult["outcome"];
  unsentTo?: string;
  accountLeft?: boolean;
};

const schema = z.object({
  id: z.uuid(),
  requestReceivedOn: z.iso.date(),
  language: z.enum(emailLocales),
});

const log = (what: string, error: unknown) => console.error(what, error instanceof Error ? error.message : error);

// Erases a member on request (card #124). The database checks the role, the
// second factor and the date again.
export async function eraseMemberAction(_previous: EraseState, formData: FormData): Promise<EraseState> {
  const parsed = schema.safeParse({
    id: formData.get("id"),
    requestReceivedOn: formData.get("requestReceivedOn"),
    language: formData.get("language"),
  });
  if (!parsed.success) return { status: "invalid" };
  if (formData.get("confirm") !== "on") return { status: "unconfirmed" };

  try {
    const candidate = await getErasureCandidate(parsed.data.id);
    if (!candidate) return { status: "not_found" };
    if (candidate.anonymised) return { status: "already" };
    if (candidate.boardMember) return { status: "board_member" };
    const result = await eraseMember(candidate, parsed.data.requestReceivedOn, parsed.data.language);
    // Something to do by hand: shown here, once.
    if (result.outcome !== "erased" || result.unsentTo || result.accountLeft) {
      return { status: result.outcome, unsentTo: result.unsentTo, accountLeft: result.accountLeft };
    }
  } catch (error) {
    log("member not erased", error);
    return { status: "error" };
  }
  // Done: back to the register, where the person is no longer shown.
  const locale = String(formData.get("locale") ?? "");
  return redirect({ href: "/vorstand/mitglieder?geloescht=1", locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale });
}
