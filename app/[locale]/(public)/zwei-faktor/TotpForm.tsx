"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { verifyTotp, type TotpState } from "./actions";

const initialState: TotpState = { status: "idle" };

// Code field of the 2FA page (card #66). Used both to finish the setup and
// for every later sign-in.
export function TotpForm({ factorId }: { factorId: string }) {
  const t = useTranslations("TwoFactor");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(verifyTotp, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="factorId" value={factorId} />
      {state.status === "error" && <Alert tone="error">{t("error")}</Alert>}

      <Field
        id="code"
        name="code"
        label={t("codeLabel")}
        hint={t("codeHint")}
        error={state.status === "invalid" ? t("invalid") : undefined}
        // Phones show the number pad and can fill in the code themselves.
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={7}
        required
        autoFocus
      />
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("verifying") : t("submit")}
      </Button>
    </form>
  );
}
