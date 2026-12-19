"use client";

import { useActionState, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { inputClasses } from "@/components/ui/Field";
import type { Application, PastAssembly } from "@/lib/membership/applications";
import { decide, type DecisionState } from "./actions";

// Open applications with the decision of the assembly (card #85). The assembly
// is chosen once: it usually decides about several persons.
export function ApplicationList({ applications, assemblies }: { applications: Application[]; assemblies: PastAssembly[] }) {
  const t = useTranslations("BoardApplications");
  const format = useFormatter();
  const [assemblyId, setAssemblyId] = useState(assemblies[0]?.id ?? "");
  // One state for the whole list: the answer stays visible when the person
  // leaves the list.
  const [state, formAction, pending] = useActionState(decide, { status: "idle" } as DecisionState);
  const decided = state.status === "admitted" || state.status === "rejected";
  const day = (value: string) => format.dateTime(new Date(value), { dateStyle: "medium", timeZone: "Europe/Berlin" });

  return (
    <div className="flex flex-col gap-6">
      {state.status !== "idle" && (
        <Alert tone={decided ? (state.emailFailed ? "warning" : "success") : "error"}>
          {t(`result.${state.status}`, { name: state.name ?? "" })}
          {decided && ` ${t(state.emailFailed ? "emailFailed" : "emailSent")}`}
        </Alert>
      )}

      {applications.length === 0 ? (
        <p className="text-muted">{t("none")}</p>
      ) : assemblies.length === 0 ? (
        <Alert tone="info">{t("noAssembly")}</Alert>
      ) : (
        <div className="flex max-w-xl flex-col gap-1.5">
          <label htmlFor="assembly" className="text-[13.5px] font-medium text-muted">{t("assembly")}</label>
          <select id="assembly" value={assemblyId} onChange={(event) => setAssemblyId(event.target.value)} className={inputClasses}>
            {assemblies.map((assembly) => (
              <option key={assembly.id} value={assembly.id}>{day(assembly.heldAt)} · {assembly.title}</option>
            ))}
          </select>
        </div>
      )}

      <ul className="flex flex-col gap-4">
        {applications.map((application) => (
          <li key={application.id}>
            <Card>
              <h2 className="text-xl">{application.name}</h2>
              <dl className="mt-2 grid gap-x-6 gap-y-1 text-[15px] sm:grid-cols-[auto_1fr]">
                <dt className="text-muted">{t("email")}</dt>
                <dd className="break-all">{application.email}</dd>
                <dt className="text-muted">{t("birthDate")}</dt>
                <dd>
                  {/* Noon: the day stays the same in every time zone. */}
                  {day(`${application.birthDate}T12:00:00Z`)}
                  {application.guardianConsent && ` · ${t("guardianConsent")}`}
                </dd>
                <dt className="text-muted">{t("feeCategory")}</dt>
                <dd>{t(`feeCategories.${application.feeCategory}`)}</dd>
                <dt className="text-muted">{t("receivedAt")}</dt>
                <dd>{day(application.receivedAt)}</dd>
              </dl>

              {assemblies.length > 0 && (
                <form action={formAction} className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-4">
                  <input type="hidden" name="memberId" value={application.id} />
                  <input type="hidden" name="assemblyId" value={assemblyId} />
                  <input type="hidden" name="name" value={application.name} />
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={`locale-${application.id}`} className="text-[13.5px] font-medium text-muted">
                      {t("emailLanguage")}
                    </label>
                    <select id={`locale-${application.id}`} name="locale" defaultValue="de" className={inputClasses}>
                      <option value="de">Deutsch</option>
                      <option value="fr">Français</option>
                      <option value="en">English</option>
                    </select>
                  </div>
                  <Button type="submit" name="decision" value="admitted" disabled={pending} aria-label={t("admitName", { name: application.name })}>
                    {t("admit")}
                  </Button>
                  <Button type="submit" name="decision" value="rejected" variant="secondary" disabled={pending} aria-label={t("rejectName", { name: application.name })}>
                    {t("reject")}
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
