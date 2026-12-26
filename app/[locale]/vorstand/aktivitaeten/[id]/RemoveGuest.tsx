"use client";

import { useActionState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { removeGuestAction, type RemoveGuestState } from "../actions";

// "Remove" next to a guest in the list of participants (card #72). Deleting is
// final: the browser asks once more.
export function RemoveGuest({ registrationId, name }: { registrationId: string; name: string }) {
  const t = useTranslations("BoardEvents.participants");
  const [state, formAction, pending] = useActionState(removeGuestAction, { status: "idle" } as RemoveGuestState);

  function askFirst(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(t("askRemove", { name }))) event.preventDefault();
  }

  return (
    <form action={formAction} onSubmit={askFirst} className="flex flex-col items-start gap-1">
      <input type="hidden" name="registrationId" value={registrationId} />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {t("remove")}
        {/* The visible word stays part of the name for voice control (WCAG 2.5.3). */}
        <span className="sr-only">: {name}</span>
      </Button>
      {(state.status === "refused" || state.status === "error") && (
        <p role="alert" className="text-sm text-accent-red">{t("removeFailed")}</p>
      )}
    </form>
  );
}
