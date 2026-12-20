"use client";

import { useActionState, useId, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field, inputClasses } from "@/components/ui/Field";
import { endBoardMandate, recordNewMandate, resetMemberSecondFactor, type MandateState } from "./actions";

type Option = { id: string; label: string };
// Already formatted on the server (language, dates).
export type MandateRow = { id: string; name: string; role: string; period: string; startsOn: string; endsOn: string | null };

const initialState: MandateState = { status: "idle", version: 0 };
const successes = ["recorded", "ended", "reset"];

function Result({ state }: { state: MandateState }) {
  const t = useTranslations("BoardMandates");
  if (state.status === "idle") return null;
  const tone = successes.includes(state.status) ? "success" : state.status === "none" ? "info" : "error";
  return <Alert tone={tone}>{t(`result.${state.status}`)}</Alert>;
}

function Select({ name, label, options, value = "" }: { name: string; label: string; options: Option[]; value?: string }) {
  const t = useTranslations("BoardMandates");
  const id = useId(); // the member list is in two forms of the page
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-medium text-muted">
        {label}
      </label>
      <select id={id} name={name} className={inputClasses} defaultValue={value} required>
        <option value="">{t("choose")}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// Text of the chosen option, for the question before sending.
const chosen = (form: HTMLFormElement, name: string) =>
  (form.elements.namedItem(name) as HTMLSelectElement).selectedOptions[0]?.text ?? "";

function askFirst(event: FormEvent<HTMLFormElement>, question: string) {
  if (!window.confirm(question)) event.preventDefault();
}

// One state for the whole list: the message stays when a mandate leaves it.
export function CurrentMandates({ mandates, canEdit, today }: { mandates: MandateRow[]; canEdit: boolean; today: string }) {
  const t = useTranslations("BoardMandates");
  const [state, formAction, pending] = useActionState(endBoardMandate, initialState);

  // What was typed, else the recorded end, else today (or the first day, if it is later).
  function lastDay(mandate: MandateRow): string {
    if (state.values?.mandateId === mandate.id && state.values.endsOn) return state.values.endsOn;
    return mandate.endsOn ?? (mandate.startsOn > today ? mandate.startsOn : today);
  }

  return (
    <div className="flex flex-col gap-4">
      <Result state={state} />
      {mandates.length === 0 && <p className="text-muted">{t("currentEmpty")}</p>}
      <ul className="flex flex-col gap-4">
        {mandates.map((mandate) => (
          <li key={mandate.id}>
            <Card>
              <h3 className="text-lg">{mandate.name}</h3>
              <p className="mt-1 text-muted">
                {mandate.role}, {mandate.period}
              </p>
              {canEdit && (
                <form
                  key={state.version}
                  action={formAction}
                  onSubmit={(event) => askFirst(event, t("askEnd", { role: mandate.role, name: mandate.name }))}
                  className="mt-4 flex flex-wrap items-end gap-3"
                >
                  <input type="hidden" name="mandateId" value={mandate.id} />
                  <Field
                    id={`ends-${mandate.id}`}
                    name="endsOn"
                    type="date"
                    label={t("lastDay")}
                    min={mandate.startsOn}
                    defaultValue={lastDay(mandate)}
                    required
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={pending}
                    aria-label={`${t("end")}: ${mandate.name}, ${mandate.role}`}
                  >
                    {t("end")}
                  </Button>
                </form>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NewMandate({ members, roles, today }: { members: Option[]; roles: Option[]; today: string }) {
  const t = useTranslations("BoardMandates");
  const [state, formAction, pending] = useActionState(recordNewMandate, initialState);

  function ask(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;
    askFirst(event, t("askNew", { name: chosen(form, "memberId"), role: chosen(form, "roleId") }));
  }

  return (
    <div className="flex flex-col gap-4">
      <Result state={state} />
      <form key={state.version} action={formAction} onSubmit={ask} className="flex flex-col gap-5">
        <Select name="memberId" label={t("member")} options={members} value={state.values?.memberId} />
        <Select name="roleId" label={t("role")} options={roles} value={state.values?.roleId} />
        <Field
          id="startsOn"
          name="startsOn"
          type="date"
          label={t("startsOn")}
          defaultValue={state.values?.startsOn ?? today}
          required
        />
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("saving") : t("save")}
        </Button>
      </form>
    </div>
  );
}

export function SecondFactorReset({ members }: { members: Option[] }) {
  const t = useTranslations("BoardMandates");
  const [state, formAction, pending] = useActionState(resetMemberSecondFactor, initialState);

  return (
    <div className="flex flex-col gap-4">
      <Result state={state} />
      <form
        key={state.version}
        action={formAction}
        onSubmit={(event) => askFirst(event, t("askReset", { name: chosen(event.currentTarget, "memberId") }))}
        className="flex flex-col gap-5"
      >
        <Select name="memberId" label={t("member")} options={members} value={state.values?.memberId} />
        <Button type="submit" disabled={pending} className="self-start">
          {pending ? t("resetting") : t("reset")}
        </Button>
      </form>
    </div>
  );
}
