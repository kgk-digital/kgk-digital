"use client";

import { useActionState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field, inputClasses } from "@/components/ui/Field";
import { assemblyTypes, type AssemblyTextField, type AssemblyValues } from "@/services/assemblies/assemblyForm";
import { saveAssemblyAction, type AssemblyState } from "./actions";

const emptyAssembly: AssemblyValues = {
  type: "ordinary", held_at: "", location: "", title_de: "", title_fr: "", title_en: "",
  agenda_de: "", agenda_fr: "", agenda_en: "", is_election_or_statutes: false,
};

function Labelled({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-medium text-muted">{label}</label>
      {children}
      {error && <p id={`${id}-error`} className="text-sm text-accent-red">{error}</p>}
    </div>
  );
}

// Form to plan an assembly (no id) or change it before the invitation (card #91).
// `repeatsId`: second assembly after one without a quorum.
export function AssemblyForm({ id, repeatsId, assembly = emptyAssembly }: {
  id?: string;
  repeatsId?: string;
  assembly?: AssemblyValues;
}) {
  const t = useTranslations("BoardAssemblies");
  const locale = useLocale();
  const [state, formAction, pending] = useActionState(saveAssemblyAction, { status: "idle", version: 0 } as AssemblyState);
  const values = state.values ?? assembly;
  const error = (name: AssemblyTextField) => state.errors?.[name] && t(`form.errors.${state.errors[name]}`);
  const field = (name: AssemblyTextField) => ({
    id: name, name, defaultValue: values[name], error: error(name), label: t(`form.${name}`), autoComplete: "off",
  });
  const common = (name: AssemblyTextField) => ({
    id: name,
    name,
    defaultValue: values[name],
    "aria-invalid": state.errors?.[name] ? true : undefined,
    "aria-describedby": state.errors?.[name] ? `${name}-error` : undefined,
    className: inputClasses,
  });

  return (
    <div className="flex flex-col gap-5">
      {state.status !== "idle" && (
        <Alert tone={state.status === "saved" ? "success" : "error"}>{t(`form.result.${state.status}`)}</Alert>
      )}
      {/* key: after each answer the fields start again from the right values. */}
      <form key={state.version} action={formAction} noValidate>
        <input type="hidden" name="id" value={id ?? ""} />
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="repeatsId" value={repeatsId ?? ""} />
        <fieldset disabled={pending} className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Labelled id="type" label={t("form.type")} error={error("type")}>
              <select {...common("type")}>
                {assemblyTypes.map((code) => <option key={code} value={code}>{t(`types.${code}`)}</option>)}
              </select>
            </Labelled>
            <Field {...field("held_at")} type="datetime-local" />
            <Field {...field("location")} className="sm:col-span-2" />
          </div>
          <Checkbox
            id="is_election_or_statutes"
            name="is_election_or_statutes"
            defaultChecked={values.is_election_or_statutes}
            label={t("form.is_election_or_statutes")}
          />
          {(["de", "fr", "en"] as const).map((language) => (
            <div key={language} className="flex flex-col gap-4 border-t border-line pt-4">
              <Field {...field(`title_${language}`)} />
              <Labelled id={`agenda_${language}`} label={t(`form.agenda_${language}`)} error={error(`agenda_${language}`)}>
                <textarea {...common(`agenda_${language}`)} rows={5} />
              </Labelled>
            </div>
          ))}
          <p className="text-[13.5px] text-muted">{t("form.languages")}</p>
          <Button type="submit" className="self-start">{pending ? t("form.saving") : t("form.save")}</Button>
        </fieldset>
      </form>
    </div>
  );
}
