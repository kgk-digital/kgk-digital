"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, inputClasses } from "@/components/ui/Field";
import { Link } from "@/i18n/navigation";
import { eraseMemberAction, type EraseState } from "./actions";

const languages = ["de", "fr", "en"] as const;

// Form of the erasure (card #124): date of the request, language of the last
// e-mail, and a tick, because it cannot be undone.
export function EraseForm({ id, name, today, locale }: { id: string; name: string; today: string; locale: string }) {
  const t = useTranslations("MemberErasure");
  const [state, formAction, pending] = useActionState(eraseMemberAction, { status: "idle" } as EraseState);

  // Only when something is left to do by hand (e-mail or account); otherwise
  // the action goes back to the register.
  if (state.status === "erased") {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone={state.unsentTo || state.accountLeft ? "warning" : "success"}>
          {t("result.erased")}
          {state.unsentTo && ` ${t("result.unsent", { email: state.unsentTo })}`}
          {state.accountLeft && ` ${t("result.accountLeft")}`}
        </Alert>
        <Link href="/vorstand/mitglieder" className={buttonClasses({ className: "self-start" })}>
          {t("backToRegister")}
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="locale" value={locale} />
      {state.status !== "idle" && state.status !== "unconfirmed" && (
        <Alert tone="error">{t(`result.${state.status}`)}</Alert>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id="requestReceivedOn"
          name="requestReceivedOn"
          type="date"
          max={today}
          defaultValue={today}
          required
          label={t("requestReceivedOn")}
          hint={t("requestHint")}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="language" className="text-[13.5px] font-medium text-muted">
            {t("language")}
          </label>
          <select id="language" name="language" defaultValue="de" className={`${inputClasses} h-11.5`} aria-describedby="language-hint">
            {languages.map((language) => (
              <option key={language} value={language} lang={language}>
                {t(`languages.${language}`)}
              </option>
            ))}
          </select>
          <p id="language-hint" className="text-[13.5px] text-muted">
            {t("languageHint")}
          </p>
        </div>
      </div>
      <Checkbox
        id="confirm"
        name="confirm"
        label={t("confirm", { name })}
        error={state.status === "unconfirmed" ? t("unconfirmed") : undefined}
      />
      <Button type="submit" variant="danger" disabled={pending} className="self-start">
        {pending ? t("erasing") : t("submit")}
      </Button>
    </form>
  );
}
