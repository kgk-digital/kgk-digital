"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import type { SettingsGroup } from "@/services/settings/settingsForm";
import { saveSettingsGroup, type SettingsState } from "./actions";

export type SettingsField = {
  name: "student" | "worker" | "dueDate" | "referenceTemplate" | "paypalMeUrl" | "holder" | "bank" | "iban" | "bic";
  value: string;
  type?: "text" | "date" | "url";
  inputMode?: "decimal";
  hint?: boolean; // text in BoardSettings.hints
};

const initialState: SettingsState = { status: "idle", version: 0 };

// One settings form (card #92). Without the right to change it, the same
// values are shown as disabled fields.
export function SettingsForm({ group, fields, canEdit }: { group: SettingsGroup; fields: SettingsField[]; canEdit: boolean }) {
  const t = useTranslations("BoardSettings");
  const [state, formAction, pending] = useActionState(saveSettingsGroup, initialState);

  return (
    <div className="flex flex-col gap-5">
      {state.status !== "idle" && (
        <Alert tone={state.status === "saved" ? "success" : "error"}>{t(`result.${state.status}`)}</Alert>
      )}
      {/* key: after each answer the fields start again, from the typed values
          or, once saved, from the saved ones. */}
      <form key={state.version} action={formAction} noValidate>
        <input type="hidden" name="group" value={group} />
        <fieldset disabled={!canEdit || pending} className="grid gap-5 sm:grid-cols-2">
          <legend className="sr-only">{t(`groups.${group}`)}</legend>
          {fields.map((field) => (
            <Field
              key={field.name}
              id={field.name}
              name={field.name}
              type={field.type ?? "text"}
              inputMode={field.inputMode}
              label={t(`fields.${field.name}`)}
              hint={field.hint ? t(`hints.${field.name}`) : undefined}
              defaultValue={state.values?.[field.name] ?? field.value}
              error={state.errors?.[field.name] && t(`errors.${state.errors[field.name]}`)}
              className={group === "paypal" || field.name === "referenceTemplate" ? "sm:col-span-2" : ""}
              autoComplete="off"
            />
          ))}
          {canEdit && (
            <Button type="submit" className="justify-self-start sm:col-span-2">
              {pending ? t("saving") : t("save")}
            </Button>
          )}
        </fieldset>
      </form>
      {!canEdit && <p className="text-[13.5px] text-muted">{t("readOnly")}</p>}
    </div>
  );
}
