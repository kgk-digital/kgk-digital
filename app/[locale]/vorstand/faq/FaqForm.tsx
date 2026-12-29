"use client";

import { useActionState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, inputClasses, selectClasses } from "@/components/ui/Field";
import { defaultPosition, faqTopics, type FaqTextField, type FaqValues } from "@/services/faq/faqForm";
import { deleteFaqAction, saveFaqAction, type DeleteFaqState, type FaqState } from "./actions";

const emptyEntry: FaqValues = {
  topic: "membership", position: defaultPosition,
  question_de: "", question_fr: "", question_en: "", answer_de: "", answer_fr: "", answer_en: "",
  published: false,
};

const languages = ["de", "fr", "en"] as const;

// Label and error around a select or a textarea, like the component Field.
function Labelled({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-medium text-muted">{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="text-sm text-accent-red">{error}</p>}
    </div>
  );
}

// Form to create (no id) or change a question (card #126).
export function FaqForm({ id, entry = emptyEntry }: { id?: string; entry?: FaqValues }) {
  const t = useTranslations("BoardFaq");
  const tTopic = useTranslations("FaqPage.topics");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(saveFaqAction, { status: "idle", version: 0 } as FaqState);
  const values = state.values ?? entry;

  const error = (name: FaqTextField) => state.errors?.[name] && t(`errors.${state.errors[name]}`);
  const common = (name: FaqTextField) => ({
    id: name,
    name,
    defaultValue: values[name],
    "aria-invalid": state.errors?.[name] ? true : undefined,
    "aria-describedby": state.errors?.[name] ? `${name}-error` : undefined,
    className: inputClasses,
  });
  const field = (name: FaqTextField) => ({ id: name, name, defaultValue: values[name], error: error(name) });

  return (
    <div className="flex flex-col gap-5">
      {state.status !== "idle" && (
        <Alert tone={state.status === "saved" ? "success" : "error"}>{t(`result.${state.status}`)}</Alert>
      )}
      {/* key: after each answer the fields start again from the right values. */}
      <form key={state.version} action={formAction} noValidate>
        <input type="hidden" name="id" value={id ?? ""} />
        <input type="hidden" name="locale" value={locale} />
        <fieldset disabled={pending} className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Labelled id="topic" label={t("fields.topic")} error={error("topic")}>
              <select {...common("topic")} className={selectClasses}>
                {faqTopics.map((code) => <option key={code} value={code}>{tTopic(code)}</option>)}
              </select>
            </Labelled>
            <Field {...field("position")} inputMode="numeric" label={t("fields.position")} hint={t("hints.position")} autoComplete="off" />
          </div>
          <Checkbox id="published" name="published" defaultChecked={values.published} label={t("fields.published")} />

          {languages.map((language) => (
            <fieldset key={language} className="flex flex-col gap-4 border-t border-line pt-4">
              <legend className="sr-only">{t(`languages.${language}`)}</legend>
              <Field {...field(`question_${language}`)} label={t(`fields.question_${language}`)} autoComplete="off" />
              <Labelled id={`answer_${language}`} label={t(`fields.answer_${language}`)} error={error(`answer_${language}`)}>
                <textarea {...common(`answer_${language}`)} rows={5} />
              </Labelled>
            </fieldset>
          ))}
          <p className="text-[13.5px] text-muted">{t("hints.languages")}</p>

          <Button type="submit" className="self-start">{pending ? t("saving") : t("save")}</Button>
        </fieldset>
      </form>
    </div>
  );
}

// Deleting needs a tick: it cannot be undone. Hiding is the other way.
export function DeleteFaq({ id }: { id: string }) {
  const t = useTranslations("BoardFaq.delete");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(deleteFaqAction, { status: "idle" } as DeleteFaqState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="locale" value={locale} />
      {state.status !== "idle" && state.status !== "unconfirmed" && <Alert tone="error">{t(state.status)}</Alert>}
      <Checkbox
        id="confirm"
        name="confirm"
        label={t("confirm")}
        error={state.status === "unconfirmed" ? t("unconfirmed") : undefined}
      />
      <Button type="submit" variant="secondary" disabled={pending} className="self-start">{t("button")}</Button>
    </form>
  );
}
