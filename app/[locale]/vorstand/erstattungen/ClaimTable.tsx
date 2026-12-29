import { useFormatter, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";
import { Link } from "@/i18n/navigation";
import type { BoardClaim } from "@/lib/reimbursements/board";
import { stateTones } from "@/lib/reimbursements/states";

export function ClaimTable({ claims }: { claims: BoardClaim[] }) {
  const t = useTranslations("BoardReimbursements");
  const format = useFormatter();
  if (claims.length === 0) return <p className="text-muted">{t("none")}</p>;

  return (
    <Table>
      <thead>
        <tr>
          <th scope="col">{t("columns.member")}</th>
          <th scope="col">{t("columns.purpose")}</th>
          <th scope="col">{t("columns.amount")}</th>
          <th scope="col">{t("columns.spentOn")}</th>
          <th scope="col">{t("columns.state")}</th>
        </tr>
      </thead>
      <tbody>
        {claims.map((claim) => (
          <tr key={claim.id}>
            <td>
              <Link href={`/vorstand/erstattungen/${claim.id}`} className="font-semibold text-brand-600 hover:underline">
                {claim.member}
              </Link>
            </td>
            <td>{claim.purpose}</td>
            <td className="whitespace-nowrap">{format.number(claim.amount, { style: "currency", currency: "EUR" })}</td>
            <td className="whitespace-nowrap">{format.dateTime(new Date(`${claim.spentOn}T12:00:00Z`), { dateStyle: "medium" })}</td>
            <td><Badge tone={stateTones[claim.state]}>{t(`states.${claim.state}`)}</Badge></td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
