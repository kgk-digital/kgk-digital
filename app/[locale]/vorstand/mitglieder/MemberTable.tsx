"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge, type Tone } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Field, inputClasses } from "@/components/ui/Field";
import { Table } from "@/components/ui/Table";
import { Link } from "@/i18n/navigation";
import {
  countByStatus,
  filterRegister,
  memberStatuses,
  parseStatusFilter,
  type RegisterEntry,
  type StatusFilter,
} from "@/domain/membership/register";
import type { MemberStatus } from "@/domain/rules";

const tones: Record<MemberStatus, Tone> = {
  active: "green", dormant: "yellow", excluded: "red", honorary: "gold", pending: "blue", rejected: "grey",
};

// Register with search and status filter (card #86). Filtered in the browser:
// a name typed in the search never ends up in a URL or a server log.
// canErase: chair or secretary general, who erase a member on request (card #124).
export function MemberTable({ members, canErase }: { members: RegisterEntry[]; canErase: boolean }) {
  const t = useTranslations("MemberRegister");
  const locale = useLocale();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const counts = countByStatus(members);
  const shown = filterRegister(members, { status, search });

  return (
    <div className="flex flex-col gap-5">
      <div className="grid items-end gap-4 sm:grid-cols-[1fr_auto_auto]">
        <Field id="register-search" type="search" label={t("search")} value={search} onChange={(event) => setSearch(event.target.value)} autoComplete="off" />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="register-status" className="text-[13.5px] font-medium text-muted">
            {t("status")}
          </label>
          <select
            id="register-status"
            value={status}
            onChange={(event) => setStatus(parseStatusFilter(event.target.value))}
            className={inputClasses}
          >
            {(["all", ...memberStatuses] as const).map((value) => (
              <option key={value} value={value}>
                {t(`statuses.${value}`)} ({counts[value]})
              </option>
            ))}
          </select>
        </div>
        {/* A normal link, not <Link>: it downloads a file and must not be prefetched. */}
        <a
          href={`/${locale}/vorstand/mitglieder/export${status === "all" ? "" : `?status=${status}`}`}
          download
          className={buttonClasses({ variant: "secondary" })}
        >
          {t("export")}
        </a>
      </div>
      <p className="text-[13.5px] text-muted">{t("exportHint")}</p>
      {canErase && (
        <p className="text-[13.5px] text-muted">
          {t("erasureHint")}{" "}
          <Link href="/vorstand/mitglieder/loeschungen" className="text-brand-600 underline">
            {t("erasureLog")}
          </Link>
        </p>
      )}

      <p aria-live="polite" className="font-medium">
        {t("count", { count: shown.length })}
      </p>

      {shown.length > 0 && (
        <Table>
          <thead>
            <tr>
              <th scope="col">{t("name")}</th>
              <th scope="col">{t("status")}</th>
              <th scope="col">{t("feeCategory")}</th>
              <th scope="col">{t("joined")}</th>
              <th scope="col">{t("email")}</th>
              {canErase && <th scope="col">{t("actions")}</th>}
            </tr>
          </thead>
          <tbody>
            {shown.map((member) => (
              <tr key={member.id}>
                <td className="font-semibold">
                  {member.lastName}, {member.firstName}
                </td>
                <td>
                  <Badge tone={member.status ? tones[member.status] : "grey"}>{t(`statuses.${member.status ?? "later"}`)}</Badge>
                </td>
                <td>{t(`feeCategories.${member.feeCategory}`)}</td>
                <td className="whitespace-nowrap">
                  {t("fiscalYear", { start: String(member.joinedFiscalYear), end: String(member.joinedFiscalYear + 1).slice(-2) })}
                </td>
                <td>
                  <a href={`mailto:${encodeURIComponent(member.email)}`} className="text-brand-600 hover:underline">
                    {member.email}
                  </a>
                </td>
                {canErase && (
                  <td>
                    <Link href={`/vorstand/mitglieder/${member.id}/loeschen`} className="text-accent-red hover:underline">
                      {t("erase")}
                      <span className="sr-only">: {member.firstName} {member.lastName}</span>
                    </Link>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
