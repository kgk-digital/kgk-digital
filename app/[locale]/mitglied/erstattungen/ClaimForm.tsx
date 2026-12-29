"use client";

import { useActionState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field, inputClasses } from "@/components/ui/Field";
import type { EventChoice } from "@/lib/reimbursements/member";
import type { ClaimValues } from "@/services/reimbursements/claimForm";
import { fileClaimAction, type ClaimState } from "./actions";

const empty: ClaimValues = { amount: "", spent_on: "", purpose: "", event_id: "" };

// New expense claim with its receipt (card #130).
export function ClaimForm({ events, today }: { events: EventChoice[]; today: string }) {
  const t = useTranslations("MemberReimbursements.form");
  const format = useFormatter();
  const [state, formAction, pending] = useActionState(fileClaimAction, { status: "idle", version: 0 } as ClaimState);
  const values = state.values ?? empty;
  const error = (name: keyof NonNullable<ClaimState["errors"]>) => state.errors?.[name] && t(`errors.${state.errors[name]}`);
  const described = (name: string, hint: boolean) =>
    [hint ? `${name}-hint` : null, state.errors?.[name as keyof NonNullable<ClaimState["errors"]>] ? `${name}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div className="flex flex-col gap-5">
      {state.status !== "idle" && (
        <Alert tone={state.status === "filed" ? "success" : "error"}>{t(`result.${state.status}`)}</Alert>
      )}
      <form key={state.version} action={formAction} className="flex flex-col gap-4" noValidate>
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="amount"
              name="amount"
              inputMode="decimal"
              label={t("amount")}
              hint={t("amountHint")}
              defaultValue={values.amount}
              error={error("amount")}
              autoComplete="off"
            />
            <Field
              id="spent_on"
              name="spent_on"
              type="date"
              max={today}
              label={t("spentOn")}
              defaultValue={values.spent_on}
              error={error("spent_on")}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="purpose" className="text-[13.5px] font-medium text-muted">{t("purpose")}</label>
            <textarea
              id="purpose"
              name="purpose"
              rows={2}
              defaultValue={values.purpose}
              className={inputClasses}
              aria-invalid={state.errors?.purpose ? true : undefined}
              aria-describedby={described("purpose", true)}
            />
            <p id="purpose-hint" className="text-[13.5px] text-muted">{t("purposeHint")}</p>
            {error("purpose") && <p id="purpose-error" className="text-sm text-accent-red">{error("purpose")}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="event_id" className="text-[13.5px] font-medium text-muted">{t("event")}</label>
            <select id="event_id" name="event_id" defaultValue={values.event_id} className={`${inputClasses} h-11.5`}>
              <option value="">{t("noEvent")}</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title} ({format.dateTime(new Date(event.startsAt), { dateStyle: "medium", timeZone: "Europe/Berlin" })})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="receipt" className="text-[13.5px] font-medium text-muted">{t("receipt")}</label>
            <input
              id="receipt"
              name="receipt"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              capture="environment"
              className="text-[14.5px] file:mr-3 file:rounded-field file:border file:border-line-strong file:bg-white file:px-3 file:py-2 file:font-semibold"
              aria-invalid={state.errors?.receipt ? true : undefined}
              aria-describedby={described("receipt", true)}
            />
            <p id="receipt-hint" className="text-[13.5px] text-muted">{t("receiptHint")}</p>
            {error("receipt") && <p id="receipt-error" className="text-sm text-accent-red">{error("receipt")}</p>}
          </div>
          <Button type="submit" className="self-start">{pending ? t("sending") : t("submit")}</Button>
        </fieldset>
      </form>
    </div>
  );
}
