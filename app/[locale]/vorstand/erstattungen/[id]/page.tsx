import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { canDecideClaims, currentMemberId, getClaim } from "@/lib/reimbursements/board";
import { stateTones } from "@/lib/reimbursements/states";
import { BoardPage } from "../../BoardPage";
import { requireClaimReader } from "../access";
import { DecisionForm } from "../DecisionForm";

type Params = Promise<{ locale: string; id: string }>;

// The address is only known per request, and the menu of the site reads it: no
// placeholder to prepare at build time.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardReimbursements");
  return { title: t("claim"), robots: { index: false } };
}

async function Claim({ params }: { params: Params }) {
  const { locale, id } = await params;
  await requireClaimReader(locale);
  const t = await getTranslations("BoardReimbursements");
  const format = await getFormatter();

  const claim = z.uuid().safeParse(id).success ? await getClaim(id) : null;
  if (!claim) return <Alert tone="error">{t("notFound")}</Alert>;
  const [decides, me] = await Promise.all([canDecideClaims(), currentMemberId()]);
  // Four eyes: nobody decides on their own claim.
  const own = claim.memberId === me;
  const day = (value: string) => format.dateTime(new Date(value), { dateStyle: "medium", timeZone: "Europe/Berlin" });

  const rows: [string, React.ReactNode][] = [
    [t("columns.member"), <a key="m" href={`mailto:${claim.email}`} className="text-brand-600 underline">{claim.member}</a>],
    [t("columns.amount"), format.number(claim.amount, { style: "currency", currency: "EUR" })],
    [t("columns.spentOn"), format.dateTime(new Date(`${claim.spentOn}T12:00:00Z`), { dateStyle: "medium" })],
    [t("columns.purpose"), claim.purpose],
    [t("columns.event"), claim.event ?? t("noEvent")],
    [t("columns.filedOn"), day(claim.createdAt)],
  ];
  if (claim.decidedAt) rows.push([t("columns.decidedOn"), day(claim.decidedAt)]);
  if (claim.note) rows.push([t("columns.note"), claim.note]);
  if (claim.paidAt) rows.push([t("columns.paidOn"), day(claim.paidAt)]);

  return (
    <Card className="max-w-3xl">
      <Badge tone={stateTones[claim.state]}>{t(`states.${claim.state}`)}</Badge>
      <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="font-semibold">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4">
        {/* The route gives a link to the file valid for one minute. */}
        <a href={`/api/receipts/${claim.id}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-600 underline">
          {t("receipt", { name: claim.receiptName })}
        </a>
      </p>
      {/* Nothing left to do once rejected or paid. */}
      {decides && (claim.state === "submitted" || claim.state === "approved") && (
        <div className="mt-6 border-t border-line pt-5">
          {own ? <Alert tone="info">{t("ownClaim")}</Alert> : <DecisionForm id={claim.id} state={claim.state} />}
        </div>
      )}
    </Card>
  );
}

export default async function ClaimPage({ params }: { params: Params }) {
  const t = await getTranslations("BoardReimbursements");
  return (
    <BoardPage back="/vorstand/erstattungen" backLabel={t("title")} title={t("claim")}>
      <Claim params={params} />
    </BoardPage>
  );
}
