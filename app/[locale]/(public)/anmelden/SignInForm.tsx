"use client";

import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { requestMagicLink, type SignInState } from "./actions";

const initialState: SignInState = { status: "idle" };

// E-mail form of the sign-in page (card #66). Works without JavaScript too:
// the Server Action is a normal form submission.
export function SignInForm({ linkError }: { linkError: boolean }) {
  const t = useTranslations("SignIn");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(requestMagicLink, initialState);

  if (state.status === "sent") {
    return <Alert tone="success">{t("sent")}</Alert>;
  }

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {/* The link in the e-mail opens the site in this language. */}
      <input type="hidden" name="locale" value={locale} />
      {linkError && state.status === "idle" && <Alert tone="error">{t("linkError")}</Alert>}
      {state.status === "error" && <Alert tone="error">{t("error")}</Alert>}

      <Field
        id="email"
        name="email"
        type="email"
        label={t("emailLabel")}
        hint={t("emailHint")}
        error={state.status === "invalid" ? t("invalid") : undefined}
        autoComplete="email"
        required
      />
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("sending") : t("submit")}
      </Button>
    </form>
  );
}
