"use client";

import { useActionState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { sendInvitationAction, type InvitationState } from "./actions";

// Step 1: send the invitation to every member (card #91). After the last day
// (statute § 6.1 e) the board must tick that it invites all the same.
export function Invitation({ id, deadline, late, sentAt, queue, canSend, noticeDays }: {
  id: string;
  deadline: string; // YYYY-MM-DD
  late: boolean;
  sentAt: string | null;
  queue: { waiting: number; failed: number };
  canSend: boolean;
  noticeDays: number;
}) {
  const t = useTranslations("BoardAssemblies.invitation");
  const format = useFormatter();
  const [state, formAction, pending] = useActionState(sendInvitationAction, { status: "idle" } as InvitationState);
  const day = (value: string) => format.dateTime(new Date(value), { dateStyle: "long", timeZone: "Europe/Berlin" });

  if (sentAt) {
    return (
      <div className="flex flex-col gap-3">
        <Alert tone="success">{t("sentOn", { date: day(sentAt) })}</Alert>
        {queue.waiting > 0 && <p>{t("waiting", { count: queue.waiting })}</p>}
        {queue.failed > 0 && <Alert tone="error">{t("failed", { count: queue.failed })}</Alert>}
      </div>
    );
  }
  if (!canSend) return <p className="text-muted">{t("notSent")}</p>;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={id} />
      {state.status !== "idle" && state.status !== "sent" && <Alert tone="error">{t(`result.${state.status}`)}</Alert>}
      {late ? (
        <>
          <Alert tone="warning">{t("late", { days: noticeDays, date: day(`${deadline}T12:00:00Z`) })}</Alert>
          <Checkbox id="late" name="late" label={t("sendLate")} />
        </>
      ) : (
        <p>{t("deadline", { days: noticeDays, date: day(`${deadline}T12:00:00Z`) })}</p>
      )}
      <p className="text-[14px] text-muted">{t("hint")}</p>
      <Button type="submit" disabled={pending} className="self-start">{pending ? t("sending") : t("send")}</Button>
    </form>
  );
}
