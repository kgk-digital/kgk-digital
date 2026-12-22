"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { inputClasses } from "@/components/ui/Field";
import { Table } from "@/components/ui/Table";
import type { Rules } from "@/domain/rules";
import { summarizeAssembly, type Attendee, type AttendanceStatus } from "@/services/assemblies/summary";
import { saveAttendanceAction, type AttendanceState } from "./actions";

type Props = {
  id: string;
  attendees: Attendee[]; // as saved
  assembly: { memberCount: number; isElectionOrStatutes: boolean; isRepeat: boolean };
  rules: Pick<Rules, "quorumOrdinary" | "quorumElection"> & { maxProxies: number };
  canEdit: boolean;
  retryUntil: string; // translated date, for a second assembly
};

const statuses: AttendanceStatus[] = ["present", "excused", "absent"];

// Steps 2 and 3: attendance with proxies, quorum and the list of voters (card
// #91). Quorum and voters follow every click; nothing counts before it is saved.
export function Attendance({ id, attendees, assembly, rules, canEdit, retryUntil }: Props) {
  const t = useTranslations("BoardAssemblies");
  const [rows, setRows] = useState(attendees);
  const [changed, setChanged] = useState(false);
  const [state, setState] = useState<AttendanceState>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const summary = summarizeAssembly(rows, assembly, rules);

  const present = rows.filter((row) => row.status === "present");
  const proxiesOf = (holderId: string) => rows.filter((row) => row.proxyId === holderId).length;

  function change(memberId: string, data: Partial<Attendee>) {
    setChanged(true);
    setState({ status: "idle" });
    setRows((current) =>
      current.map((row) => {
        if (row.id === memberId) {
          const next = { ...row, ...data };
          // Who is in the room votes for themselves.
          return next.status === "present" ? { ...next, proxyId: null } : next;
        }
        // The holder has left the room: the proxy is free again.
        return data.status && data.status !== "present" && row.proxyId === memberId ? { ...row, proxyId: null } : row;
      }),
    );
  }

  function save() {
    startTransition(async () => {
      const answer = await saveAttendanceAction(
        id,
        rows.map((row) => ({ member: row.id, status: row.status ?? "absent", proxy: row.proxyId })),
      );
      setState(answer);
      if (answer.status === "saved") setChanged(false);
    });
  }

  return (
    <>
      <Card>
        <h2 className="text-xl">{t("attendance.title")}</h2>
        <p className="mt-1 text-muted">{t("attendance.intro", { max: rules.maxProxies })}</p>

        <div className="mt-4" aria-live="polite">
          <Alert tone={summary.quorate ? "success" : "warning"}>
            <b>{t(summary.quorate ? "quorum.yes" : "quorum.no")}</b>{" "}
            {assembly.isRepeat
              ? t("quorum.repeat", { present: summary.present, represented: summary.represented })
              : t("quorum.count", { counted: summary.counted, present: summary.present, represented: summary.represented, required: summary.required, members: assembly.memberCount })}
            {!summary.quorate && !assembly.isRepeat && ` ${t("quorum.retry", { date: retryUntil })}`}
          </Alert>
        </div>

        <div className="mt-4">
          <Table>
            <thead>
              <tr>
                <th scope="col">{t("attendance.name")}</th>
                <th scope="col">{t("attendance.status")}</th>
                <th scope="col">{t("attendance.proxy")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    {row.name}
                    {row.votingRight !== "allowed" && (
                      <span className="block text-[13px] text-muted">{t(`reasons.${row.votingRight}`)}</span>
                    )}
                  </td>
                  <td>
                    <div role="radiogroup" aria-label={t("attendance.statusOf", { name: row.name })} className="flex flex-wrap gap-x-4 gap-y-1">
                      {statuses.map((status) => (
                        <label key={status} className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap">
                          <input
                            type="radio"
                            name={`status-${row.id}`}
                            checked={(row.status ?? "absent") === status}
                            onChange={() => change(row.id, { status })}
                            disabled={!canEdit || pending}
                            className="size-[17px] accent-brand-600"
                          />
                          {t(`attendance.${status}`)}
                        </label>
                      ))}
                    </div>
                  </td>
                  <td>
                    {/* Only a vote can be given, so only for those who have one. */}
                    {row.status !== "present" && row.votingRight === "allowed" && (
                      <select
                        aria-label={t("attendance.proxyOf", { name: row.name })}
                        value={row.proxyId ?? ""}
                        onChange={(event) => change(row.id, { proxyId: event.target.value || null })}
                        disabled={!canEdit || pending}
                        className={`${inputClasses} min-w-44`}
                      >
                        <option value="">{t("attendance.noProxy")}</option>
                        {present.map((holder) => (
                          <option
                            key={holder.id}
                            value={holder.id}
                            disabled={row.proxyId !== holder.id && proxiesOf(holder.id) >= rules.maxProxies}
                          >
                            {holder.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>

        {canEdit && (
          <div className="mt-4 flex flex-col items-start gap-3">
            <Button onClick={save} disabled={pending}>{pending ? t("form.saving") : t("attendance.save")}</Button>
            <p role="status" className={state.status === "idle" || state.status === "saved" ? "text-muted" : "text-accent-red"}>
              {changed && state.status === "idle" ? t("attendance.unsaved") : state.status !== "idle" && t(`attendance.result.${state.status}`)}
            </p>
          </div>
        )}
      </Card>

      <Card>
        <h2 className="text-xl">{t("voters.title", { count: summary.voters.length })}</h2>
        <p className="mt-1 text-muted">{t("voters.intro")}</p>
        {changed && <p className="mt-2 font-semibold">{t("attendance.unsaved")}</p>}
        {summary.voters.length === 0 ? (
          <p className="mt-3 text-muted">{t("voters.none")}</p>
        ) : (
          <ol className="mt-4 list-decimal space-y-1 pl-6">
            {summary.voters.map((voter) => (
              <li key={voter.id}>
                {voter.name}{" "}
                {voter.representedBy && <Badge tone="blue">{t("voters.representedBy", { name: voter.representedBy })}</Badge>}
              </li>
            ))}
          </ol>
        )}
        {summary.withoutVote.length > 0 && (
          <>
            <h3 className="mt-5 text-lg">{t("voters.withoutVote")}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              {summary.withoutVote.map((member) => (
                <li key={member.id}>{member.name}: {t(`reasons.${member.reason}`)}</li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}
