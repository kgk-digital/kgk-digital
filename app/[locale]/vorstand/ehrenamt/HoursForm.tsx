"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { inputClasses } from "@/components/ui/Field";
import { saveHoursAction, type HoursState } from "./actions";

// Hours one helper actually helped (card #129). Prefilled with the length of
// the task, so a click is enough in the usual case.
export function HoursForm({ taskId, memberId, name, hours, suggested }: {
  taskId: string;
  memberId: string;
  name: string;
  hours: number | null;
  suggested: number;
}) {
  const t = useTranslations("BoardVolunteering.helpers");
  const [state, formAction, pending] = useActionState(saveHoursAction, { status: "idle", version: 0 } as HoursState);
  const inputId = `hours-${memberId}`;

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="taskId" value={taskId} />
      <input type="hidden" name="memberId" value={memberId} />
      <label htmlFor={inputId} className="sr-only">{t("hoursFor", { name })}</label>
      <input
        id={inputId}
        name="hours"
        inputMode="decimal"
        defaultValue={String(hours ?? suggested).replace(".", ",")}
        className={inputClasses}
        // A small field for a number of hours: the common classes make it as
        // wide as the column.
        style={{ width: "5.5rem" }}
        aria-invalid={state.status === "invalid" ? true : undefined}
      />
      <Button type="submit" size="sm" variant={hours === null ? "primary" : "secondary"} disabled={pending}>
        {t(hours === null ? "record" : "update")}
      </Button>
      <p role="status" className={`text-sm ${state.status === "saved" || state.status === "idle" ? "text-muted" : "text-accent-red"}`}>
        {state.status !== "idle" && t(`result.${state.status}`)}
      </p>
    </form>
  );
}
