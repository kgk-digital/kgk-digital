"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import type { AssemblyAction } from "@/lib/assemblies/board";
import { changeAssemblyAction, type ChangeState } from "./actions";

// Close, reopen or cancel an assembly, after a tick (card #91).
export function ChangeAssembly({ id, action }: { id: string; action: AssemblyAction }) {
  const t = useTranslations("BoardAssemblies.change");
  const [state, formAction, pending] = useActionState(changeAssemblyAction, { status: "idle" } as ChangeState);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value={action} />
      {state.status !== "idle" && state.status !== "unconfirmed" && state.status !== "done" && (
        <Alert tone="error">{t(`result.${state.status}`)}</Alert>
      )}
      <p className="text-muted">{t(`${action}.text`)}</p>
      <Checkbox
        id={`confirm-${action}`}
        name="confirm"
        label={t(`${action}.confirm`)}
        error={state.status === "unconfirmed" ? t("result.unconfirmed") : undefined}
      />
      <Button type="submit" variant={action === "close" ? "primary" : "secondary"} disabled={pending} className="self-start">
        {t(`${action}.button`)}
      </Button>
    </form>
  );
}
