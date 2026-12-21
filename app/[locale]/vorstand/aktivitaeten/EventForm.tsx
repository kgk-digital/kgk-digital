"use client";

import { useActionState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, inputClasses } from "@/components/ui/Field";
import { eventCategories, eventStatuses, type EventTextField, type EventValues } from "@/services/events/eventForm";
import { deleteEventAction, saveEventAction, type DeleteState, type EventState } from "./actions";

const emptyEvent: EventValues = {
  title_de: "", title_fr: "", title_en: "", description_de: "", description_fr: "", description_en: "",
  location: "", starts_at: "", ends_at: "", capacity: "", category: "sport", status: "draft", is_public: false,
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

// Form to create (no id) or change an event (card #89).
export function EventForm({ id, event = emptyEvent }: { id?: string; event?: EventValues }) {
  const t = useTranslations("BoardEvents");
  const tCategory = useTranslations("Categories");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(saveEventAction, { status: "idle", version: 0 } as EventState);
  const values = state.values ?? event;

  const error = (name: EventTextField) => state.errors?.[name] && t(`errors.${state.errors[name]}`);
  const common = (name: EventTextField) => ({
    id: name,
    name,
    defaultValue: values[name],
    "aria-invalid": state.errors?.[name] ? true : undefined,
    "aria-describedby": state.errors?.[name] ? `${name}-error` : undefined,
    className: inputClasses,
  });
  const field = (name: EventTextField) => ({ id: name, name, defaultValue: values[name], error: error(name) });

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
            <Field {...field("starts_at")} type="datetime-local" label={t("fields.starts_at")} />
            <Field {...field("ends_at")} type="datetime-local" label={t("fields.ends_at")} />
            <Field {...field("location")} label={t("fields.location")} autoComplete="off" />
            <Field {...field("capacity")} inputMode="numeric" label={t("fields.capacity")} hint={t("hints.capacity")} autoComplete="off" />
            <Labelled id="category" label={t("fields.category")} error={error("category")}>
              <select {...common("category")}>
                {eventCategories.map((code) => <option key={code} value={code}>{tCategory(code)}</option>)}
              </select>
            </Labelled>
            <Labelled id="status" label={t("fields.status")} error={error("status")}>
              <select {...common("status")}>
                {eventStatuses.map((code) => <option key={code} value={code}>{t(`statuses.${code}`)}</option>)}
              </select>
            </Labelled>
          </div>
          <Checkbox id="is_public" name="is_public" defaultChecked={values.is_public} label={t("fields.is_public")} />

          {languages.map((language) => (
            <fieldset key={language} className="flex flex-col gap-4 border-t border-line pt-4">
              <legend className="sr-only">{t(`languages.${language}`)}</legend>
              <Field {...field(`title_${language}`)} label={t(`fields.title_${language}`)} autoComplete="off" />
              <Labelled
                id={`description_${language}`}
                label={t(`fields.description_${language}`)}
                error={error(`description_${language}`)}
              >
                <textarea {...common(`description_${language}`)} rows={4} />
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

// Deleting needs a tick: it cannot be undone.
export function DeleteEvent({ id }: { id: string }) {
  const t = useTranslations("BoardEvents.delete");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(deleteEventAction, { status: "idle" } as DeleteState);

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
