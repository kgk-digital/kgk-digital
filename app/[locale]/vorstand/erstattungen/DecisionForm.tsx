"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";
import type { ClaimState } from "@/lib/reimbursements/states";
import { decideClaimAction, type DecisionState } from "./actions";

// The next step of a claim (card #130): approve or reject it, then mark it as
// paid once the money has been sent. The app itself never moves money.
export function DecisionForm({ id, state }: { id: string; state: ClaimState }) {
  const t = useTranslations("BoardReimbursements.decision");
  const [answer, formAction, pending] = useActionState(decideClaimAction, { status: "idle" } as DecisionState);

  if (state === "rejected" || state === "paid") return null;
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      {answer.status !== "idle" && answer.status !== "done" && <Alert tone="error">{t(`result.${answer.status}`)}</Alert>}
      {state === "submitted" ? (
        <>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="note" className="text-[13.5px] font-medium text-muted">{t("note")}</label>
            <textarea id="note" name="note" rows={2} maxLength={300} className={inputClasses} aria-describedby="note-hint" />
            <p id="note-hint" className="text-[13.5px] text-muted">{t("noteHint")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" name="decision" value="approved" disabled={pending}>{t("approve")}</Button>
            <Button type="submit" name="decision" value="rejected" variant="secondary" disabled={pending}>{t("reject")}</Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-muted">{t("payHint")}</p>
          <Button type="submit" name="decision" value="paid" disabled={pending} className="self-start">{t("paid")}</Button>
        </>
      )}
    </form>
  );
}
