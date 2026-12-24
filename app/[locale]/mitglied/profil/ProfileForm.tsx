"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, inputClasses } from "@/components/ui/Field";
import type { ProfileInput } from "@/domain/membership/profile";
import { saveProfile, type ProfileState } from "./actions";

const initialState: ProfileState = { status: "idle", version: 0 };

// Profile form (card #80). Works without JavaScript too: the Server Action is
// a normal form submission. `fees`: label and amount of each fee category.
export function ProfileForm({ profile, fees }: { profile: ProfileInput; fees: { code: string; label: string; amount: string }[] }) {
  const t = useTranslations("MemberProfile");
  const tJoin = useTranslations("JoinPage");
  const [state, formAction, pending] = useActionState(saveProfile, initialState);
  const values = state.values ?? profile;
  const error = (field: string) => (state.errors?.[field] ? tJoin(`errors.${state.errors[field]}`) : undefined);

  return (
    <div className="flex flex-col gap-5">
      {state.status === "saved" && <Alert tone="success">{t("saved")}</Alert>}
      {state.status === "invalid" && <Alert tone="error">{t("invalid")}</Alert>}
      {state.status === "error" && <Alert tone="error">{t("error")}</Alert>}

      {/* key: after each answer the fields start again from `values`. */}
      <form key={state.version} action={formAction} className="flex flex-col gap-5" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="firstName" name="firstName" label={tJoin("fields.firstName")} defaultValue={values.firstName} error={error("firstName")} autoComplete="given-name" required />
          <Field id="lastName" name="lastName" label={tJoin("fields.lastName")} defaultValue={values.lastName} error={error("lastName")} autoComplete="family-name" required />
        </div>
        <Field id="address" name="address" label={tJoin("fields.address")} defaultValue={values.address} error={error("address")} autoComplete="street-address" required />
        <Field id="phone" name="phone" type="tel" label={t("phone")} defaultValue={values.phone} error={error("phone")} autoComplete="tel" />

        <fieldset aria-describedby={error("feeCategory") ? "feeCategory-hint feeCategory-error" : "feeCategory-hint"}>
          <legend className="text-[13.5px] font-medium text-muted">{t("feeCategory")}</legend>
          <div className="mt-2 flex flex-col gap-2">
            {fees.map((fee) => (
              <label
                key={fee.code}
                className="flex cursor-pointer items-center gap-3 rounded-field border border-line-strong bg-white px-3 py-2.5 has-checked:border-brand-600 has-checked:bg-brand-50"
              >
                <input
                  type="radio"
                  name="feeCategory"
                  value={fee.code}
                  defaultChecked={values.feeCategory === fee.code}
                  className="size-[18px] flex-none accent-brand-600"
                />
                <span className="flex-1">{fee.label}</span>
                <b className="text-brand-900">{fee.amount}</b>
              </label>
            ))}
          </div>
          <p id="feeCategory-hint" className="mt-2 text-[13.5px] text-muted">
            {t("feeCategoryHint")}
          </p>
          {error("feeCategory") && (
            <p id="feeCategory-error" className="mt-1 text-sm text-accent-red">
              {error("feeCategory")}
            </p>
          )}
        </fieldset>

        <Checkbox id="wantsMentor" name="wantsMentor" label={tJoin("conditions.wantsMentor")} defaultChecked={values.wantsMentor} />
        <Checkbox id="newsletterOptIn" name="newsletterOptIn" label={tJoin("conditions.newsletter")} defaultChecked={values.newsletterOptIn} />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="emailLanguage" className="text-[13.5px] font-medium text-muted">
            {t("emailLanguage")}
          </label>
          <select
            id="emailLanguage"
            name="emailLanguage"
            className={inputClasses}
            defaultValue={values.emailLanguage}
            aria-describedby={error("emailLanguage") ? "emailLanguage-hint emailLanguage-error" : "emailLanguage-hint"}
          >
            {(["", "de", "fr", "en"] as const).map((language) => (
              // Each language in its own name, as in the language switcher.
              <option key={language} value={language} lang={language || undefined}>
                {t(`emailLanguages.${language || "all"}`)}
              </option>
            ))}
          </select>
          <p id="emailLanguage-hint" className="text-[13.5px] text-muted">
            {t("emailLanguageHint")}
          </p>
          {error("emailLanguage") && (
            <p id="emailLanguage-error" className="text-sm text-accent-red">
              {error("emailLanguage")}
            </p>
          )}
        </div>

        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("saving") : t("save")}
        </Button>
      </form>
    </div>
  );
}
