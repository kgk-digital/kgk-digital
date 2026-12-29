"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { saveSettingsGroup, type SettingsState } from "./actions";

const initialState: SettingsState = { status: "idle", version: 0 };

// What the public donation page shows (card #132). The bank details and the
// PayPal address are otherwise for members only.
export function DonationsForm({ paypal, bank }: { paypal: boolean; bank: boolean }) {
  const t = useTranslations("BoardSettings");
  const [state, formAction, pending] = useActionState(saveSettingsGroup, initialState);
  const checked = (name: "showPaypal" | "showBank", saved: boolean) =>
    state.values ? state.values[name] === "on" : saved;

  return (
    <div className="flex flex-col gap-5">
      {state.status !== "idle" && (
        <Alert tone={state.status === "saved" ? "success" : "error"}>{t(`result.${state.status}`)}</Alert>
      )}
      <form key={state.version} action={formAction} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="group" value="donations" />
        <fieldset disabled={pending} className="flex flex-col gap-4">
          <legend className="sr-only">{t("groups.donations")}</legend>
          <Checkbox id="showPaypal" name="showPaypal" defaultChecked={checked("showPaypal", paypal)} label={t("fields.showPaypal")} />
          <Checkbox id="showBank" name="showBank" defaultChecked={checked("showBank", bank)} label={t("fields.showBank")} />
          <Button type="submit" className="self-start">
            {pending ? t("saving") : t("save")}
          </Button>
        </fieldset>
      </form>
    </div>
  );
}
