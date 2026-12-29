"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { changeHelp, type HelpState } from "./actions";

// Sign up for one task, or sign off (card #129). `title` tells screen readers
// which task the button belongs to.
export function HelpButton({ taskId, title, signedUp, full }: {
  taskId: string;
  title: string;
  signedUp: boolean;
  full: boolean;
}) {
  const t = useTranslations("MemberVolunteering");
  const [state, formAction, pending] = useActionState(changeHelp, { status: "idle" } as HelpState);
  const failed = !["idle", "signed_up", "signed_off"].includes(state.status);

  return (
    <form action={formAction} className="flex flex-col items-start gap-1.5 sm:items-end">
      <input type="hidden" name="taskId" value={taskId} />
      <input type="hidden" name="intent" value={signedUp ? "sign_off" : "sign_up"} />
      {!signedUp && full ? (
        <p className="font-semibold text-muted">{t("full")}</p>
      ) : (
        <Button
          type="submit"
          size="sm"
          variant={signedUp ? "secondary" : "primary"}
          disabled={pending}
          aria-label={t(signedUp ? "signOffFrom" : "signUpFor", { title })}
        >
          {t(signedUp ? "signOff" : "signUp")}
        </Button>
      )}
      {/* Always in the page, so that screen readers announce the answer. */}
      <p role="status" className={`text-sm ${failed ? "text-accent-red" : "text-muted"}`}>
        {state.status !== "idle" && t(`result.${state.status}`)}
      </p>
    </form>
  );
}
