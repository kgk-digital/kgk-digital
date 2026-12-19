"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field, inputClasses } from "@/components/ui/Field";
import { declareFeePayment, type DeclareState } from "./actions";

const initialState: DeclareState = { status: "idle" };

// "Ich habe bezahlt" for one fiscal year (card #82). Works without JavaScript too: the Server
// Action is a normal form submission.
export function DeclareForm({
  fiscalYear,
  today,
  methods,
}: {
  fiscalYear: number;
  today: string;
  methods: ("paypal" | "bank_transfer")[];
}) {
  const t = useTranslations("MemberFee");
  const [state, formAction, pending] = useActionState(declareFeePayment, initialState);

  if (state.status === "declared") return <Alert tone="success">{t("declared")}</Alert>;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="fiscalYear" value={fiscalYear} />
      {state.status === "error" && <Alert tone="error">{t("errors.generic")}</Alert>}
      {state.status === "invalid" && <Alert tone="error">{t(`errors.${state.error}`)}</Alert>}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`method-${fiscalYear}`} className="text-[13.5px] font-medium text-muted">
          {t("methodLabel")}
        </label>
        <select id={`method-${fiscalYear}`} name="method" className={inputClasses} defaultValue={methods[0]} required>
          {methods.map((method) => (
            <option key={method} value={method}>
              {t(`methods.${method}`)}
            </option>
          ))}
        </select>
      </div>

      <Field id={`paidOn-${fiscalYear}`} name="paidOn" type="date" label={t("paidOnLabel")} defaultValue={today} max={today} required />

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("sending") : t("submit")}
      </Button>
      <p className="text-[13.5px] text-muted">{t("declareHint")}</p>
    </form>
  );
}
