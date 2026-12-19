"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { changeSignUp, type SignUpState } from "./actions";

// Sign up for one event, or sign off (card #83). `title` tells screen readers
// which event the button belongs to.
export function SignUpButton({ eventId, title, registered, full }: {
  eventId: string;
  title: string;
  registered: boolean;
  full: boolean;
}) {
  const t = useTranslations("MemberEvents");
  const [state, formAction, pending] = useActionState(changeSignUp, { status: "idle" } as SignUpState);
  const failed = !["idle", "registered", "signed_off"].includes(state.status);

  return (
    <form action={formAction} className="flex flex-col items-start gap-1.5 sm:items-end">
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="intent" value={registered ? "sign_off" : "sign_up"} />
      {!registered && full ? (
        <p className="font-semibold text-muted">{t("full")}</p>
      ) : (
        <Button
          type="submit"
          size="sm"
          variant={registered ? "secondary" : "primary"}
          disabled={pending}
          aria-label={t(registered ? "signOffFrom" : "signUpFor", { title })}
        >
          {t(registered ? "signOff" : "signUp")}
        </Button>
      )}
      {/* Always in the page, so that screen readers announce the answer. */}
      <p role="status" className={`text-sm ${failed ? "text-accent-red" : "text-muted"}`}>
        {state.status !== "idle" && t(`result.${state.status}`)}
      </p>
    </form>
  );
}
