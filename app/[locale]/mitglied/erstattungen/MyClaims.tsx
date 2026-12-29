"use client";

import { useActionState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { MyClaim } from "@/lib/reimbursements/member";
import { stateTones } from "@/lib/reimbursements/states";
import { withdrawClaimAction, type WithdrawState } from "./actions";

function Withdraw({ id }: { id: string }) {
  const t = useTranslations("MemberReimbursements.list");
  const [state, formAction, pending] = useActionState(withdrawClaimAction, { status: "idle" } as WithdrawState);
  return (
    <form action={formAction} className="flex flex-col items-start gap-1">
      <input type="hidden" name="id" value={id} />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>{t("withdraw")}</Button>
      {state.status !== "idle" && state.status !== "withdrawn" && (
        <p role="status" className="text-sm text-accent-red">{t(`withdrawResult.${state.status}`)}</p>
      )}
    </form>
  );
}

// The member's own claims and where each one stands (card #130).
export function MyClaims({ claims }: { claims: MyClaim[] }) {
  const t = useTranslations("MemberReimbursements.list");
  const format = useFormatter();
  if (claims.length === 0) return <p className="text-muted">{t("none")}</p>;

  return (
    <ul className="flex flex-col gap-3">
      {claims.map((claim) => (
        <li key={claim.id} className="flex flex-wrap items-start justify-between gap-4 rounded-card border border-line bg-white p-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={stateTones[claim.state]}>{t(`states.${claim.state}`)}</Badge>
              <span className="font-semibold">{format.number(claim.amount, { style: "currency", currency: "EUR" })}</span>
            </div>
            <p className="mt-1.5">{claim.purpose}</p>
            <p className="text-[14px] text-muted">
              {format.dateTime(new Date(`${claim.spentOn}T12:00:00Z`), { dateStyle: "medium" })}
              {claim.event && ` · ${claim.event}`}
            </p>
            {claim.note && <p className="mt-1 text-[14px]">{t("note", { note: claim.note })}</p>}
            {/* A plain link: the route gives a link to the file valid for one minute. */}
            <a href={`/api/receipts/${claim.id}`} target="_blank" rel="noopener noreferrer" className="text-[14px] text-brand-600 underline">
              {t("receipt", { name: claim.receiptName })}
            </a>
          </div>
          {claim.state === "submitted" && <Withdraw id={claim.id} />}
        </li>
      ))}
    </ul>
  );
}
