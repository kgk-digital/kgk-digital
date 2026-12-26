"use client";

import { useActionState, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, inputClasses } from "@/components/ui/Field";
import type { EventChoice } from "@/lib/volunteering/board";
import type { TaskTextField, TaskValues } from "@/services/volunteering/taskForm";
import { deleteTaskAction, saveTaskAction, type DeleteState, type TaskState } from "./actions";

const emptyTask: TaskValues = {
  title_de: "", title_fr: "", title_en: "", note: "", location: "",
  starts_at: "", ends_at: "", needed: "", event_id: "", cancelled: false,
};

// Label and error around a select or a textarea, like the component Field.
function Labelled({ id, label, hint, error, children }: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-medium text-muted">{label}</label>
      {children}
      {hint && <p className="text-[13.5px] text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-sm text-accent-red">{error}</p>}
    </div>
  );
}

// Form to create (no id) or change a volunteer task (card #129).
export function TaskForm({ id, task = emptyTask, events }: { id?: string; task?: TaskValues; events: EventChoice[] }) {
  const t = useTranslations("BoardVolunteering");
  const format = useFormatter();
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(saveTaskAction, { status: "idle", version: 0 } as TaskState);
  const values = state.values ?? task;

  const error = (name: TaskTextField) => state.errors?.[name] && t(`errors.${state.errors[name]}`);
  const common = (name: TaskTextField) => ({
    id: name,
    name,
    defaultValue: values[name],
    "aria-invalid": state.errors?.[name] ? true : undefined,
    "aria-describedby": state.errors?.[name] ? `${name}-error` : undefined,
    className: inputClasses,
  });
  const field = (name: TaskTextField) => ({ id: name, name, defaultValue: values[name], error: error(name) });

  return (
    <div className="flex flex-col gap-5">
      {state.status !== "idle" && (
        <Alert tone={state.status === "saved" ? "success" : "error"}>{t(`result.${state.status}`)}</Alert>
      )}
      <form key={state.version} action={formAction} noValidate>
        <input type="hidden" name="id" value={id ?? ""} />
        <input type="hidden" name="locale" value={locale} />
        <fieldset disabled={pending} className="flex flex-col gap-5">
          <Field {...field("title_de")} label={t("fields.title_de")} hint={t("hints.title")} autoComplete="off" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field {...field("title_fr")} label={t("fields.title_fr")} autoComplete="off" />
            <Field {...field("title_en")} label={t("fields.title_en")} autoComplete="off" />
            <Field {...field("starts_at")} type="datetime-local" label={t("fields.starts_at")} />
            <Field {...field("ends_at")} type="datetime-local" label={t("fields.ends_at")} />
            <Field {...field("location")} label={t("fields.location")} autoComplete="off" />
            <Field {...field("needed")} inputMode="numeric" label={t("fields.needed")} autoComplete="off" />
          </div>
          <Labelled id="event_id" label={t("fields.event_id")} error={error("event_id")}>
            <select {...common("event_id")} className={`${inputClasses} h-11.5`}>
              <option value="">{t("noEvent")}</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.title} ({format.dateTime(new Date(event.startsAt), { dateStyle: "medium", timeZone: "Europe/Berlin" })})
                </option>
              ))}
            </select>
          </Labelled>
          <Labelled id="note" label={t("fields.note")} hint={t("hints.note")} error={error("note")}>
            <textarea {...common("note")} rows={3} />
          </Labelled>
          {id && <Checkbox id="cancelled" name="cancelled" defaultChecked={values.cancelled} label={t("fields.cancelled")} />}
          <Button type="submit" className="self-start">{pending ? t("saving") : t("save")}</Button>
        </fieldset>
      </form>
    </div>
  );
}

// Deleting needs a tick: it cannot be undone. Only without helpers.
export function DeleteTask({ id }: { id: string }) {
  const t = useTranslations("BoardVolunteering.delete");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(deleteTaskAction, { status: "idle" } as DeleteState);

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
