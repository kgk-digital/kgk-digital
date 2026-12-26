import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { listClaims } from "@/lib/reimbursements/board";
import { BoardPage } from "../BoardPage";
import { requireClaimReader } from "./access";
import { ClaimTable } from "./ClaimTable";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardReimbursements");
  return { title: t("title"), robots: { index: false } };
}

async function Claims({ locale }: { locale: string }) {
  await requireClaimReader(locale);
  const t = await getTranslations("BoardReimbursements");
  const format = await getFormatter();
  const claims = await listClaims();
  const sum = (state: string) => claims.filter((claim) => claim.state === state).reduce((total, claim) => total + claim.amount, 0);
  const euro = (amount: number) => format.number(amount, { style: "currency", currency: "EUR" });

  return (
    <>
      <p className="text-muted">
        {t("totals", { toDecide: euro(sum("submitted")), toPay: euro(sum("approved")) })}
      </p>
      <ClaimTable claims={claims} />
    </>
  );
}

// Expense claims (card #130): treasurer and chair decide, the auditor reads.
export default async function BoardReimbursementsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardReimbursements");
  return (
    <BoardPage back="/vorstand" backLabel={t("back")} title={t("title")} intro={t("intro")}>
      <Claims locale={locale} />
    </BoardPage>
  );
}
