"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { renewCardAction, type RenewState } from "./actions";

// Print (or save as PDF from the print dialog) and renew (card #127).
export function PrintButton() {
  const t = useTranslations("MemberCard");
  return (
    <Button type="button" onClick={() => window.print()} className="self-start">
      {t("print")}
    </Button>
  );
}

export function RenewCard() {
  const t = useTranslations("MemberCard.renew");
  const [state, formAction, pending] = useActionState(renewCardAction, { status: "idle" } as RenewState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.status === "renewed" && <Alert tone="success">{t("done")}</Alert>}
      {state.status === "error" && <Alert tone="error">{t("error")}</Alert>}
      <Checkbox
        id="confirm"
        name="confirm"
        label={t("confirm")}
        error={state.status === "unconfirmed" ? t("unconfirmed") : undefined}
      />
      <Button type="submit" variant="secondary" disabled={pending} className="self-start">
        {t("button")}
      </Button>
    </form>
  );
}
