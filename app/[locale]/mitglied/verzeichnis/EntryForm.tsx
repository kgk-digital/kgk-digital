"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, inputClasses } from "@/components/ui/Field";
import type { Entry } from "@/services/directory/entryForm";
import { removeEntryAction, saveEntryAction, type EntryState } from "./actions";

const empty: Entry = { city: null, occupation: null, canHelpWith: null, showEmail: false, showPhone: false };

// The member's own entry (card #128): nothing is listed without the tick.
export function EntryForm({ entry, hasPhone }: { entry: Entry | null; hasPhone: boolean }) {
  const t = useTranslations("MemberDirectory.entry");
  const [state, formAction, pending] = useActionState(saveEntryAction, { status: "idle", version: 0 } as EntryState);
  const [removed, removeAction, removing] = useActionState(removeEntryAction, { status: "idle", version: 0 } as EntryState);

  const current = entry ?? empty;
  const values = state.values ?? {
    city: current.city ?? "",
    occupation: current.occupation ?? "",
    canHelpWith: current.canHelpWith ?? "",
    showEmail: current.showEmail,
    showPhone: current.showPhone,
    consent: entry !== null,
  };
  const error = (name: keyof NonNullable<EntryState["errors"]>) => state.errors?.[name] && t(`errors.${state.errors[name]}`);

  return (
    <div className="flex flex-col gap-5">
      {state.status === "saved" && <Alert tone="success">{t("saved")}</Alert>}
      {removed.status === "removed" && !entry && <Alert tone="success">{t("removed")}</Alert>}
      {(state.status === "error" || removed.status === "error") && <Alert tone="error">{t("error")}</Alert>}

      <form key={state.version} action={formAction} className="flex flex-col gap-4" noValidate>
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="city" name="city" label={t("city")} defaultValue={values.city} error={error("city")} autoComplete="address-level2" />
            <Field
              id="occupation"
              name="occupation"
              label={t("occupation")}
              hint={t("occupationHint")}
              defaultValue={values.occupation}
              error={error("occupation")}
              autoComplete="organization-title"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="canHelpWith" className="text-[13.5px] font-medium text-muted">
              {t("canHelpWith")}
            </label>
            <textarea
              id="canHelpWith"
              name="canHelpWith"
              rows={3}
              defaultValue={values.canHelpWith}
              className={inputClasses}
              aria-describedby={error("canHelpWith") ? "canHelpWith-hint canHelpWith-error" : "canHelpWith-hint"}
              aria-invalid={error("canHelpWith") ? true : undefined}
            />
            <p id="canHelpWith-hint" className="text-[13.5px] text-muted">
              {t("canHelpWithHint")}
            </p>
            {error("canHelpWith") && (
              <p id="canHelpWith-error" className="text-sm text-accent-red">
                {error("canHelpWith")}
              </p>
            )}
          </div>
          <Checkbox id="showEmail" name="showEmail" defaultChecked={values.showEmail} label={t("showEmail")} />
          {hasPhone && <Checkbox id="showPhone" name="showPhone" defaultChecked={values.showPhone} label={t("showPhone")} />}
          <Checkbox id="consent" name="consent" defaultChecked={values.consent} label={t("consent")} error={error("consent")} />
          <Button type="submit" className="self-start">
            {entry ? t("update") : t("join")}
          </Button>
        </fieldset>
      </form>

      {entry && (
        <form action={removeAction} className="flex flex-col gap-2 border-t border-line pt-4">
          <p className="text-[14px] text-muted">{t("leaveText")}</p>
          <Button type="submit" variant="secondary" disabled={removing} className="self-start">
            {t("leave")}
          </Button>
        </form>
      )}
    </div>
  );
}
