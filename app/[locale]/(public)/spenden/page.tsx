import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";
import { getDonationDetails } from "@/lib/donations";
import { CopyValue } from "../../mitglied/beitrag/CopyValue";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("DonationsPage");
  return { title: t("title"), description: t("lead") };
}

// Donations (card #132, statute § 8). Ways to give that the board switched on;
// no donation receipts as long as the association may not issue them.
export default async function DonationsPage() {
  const t = await getTranslations("DonationsPage");
  const details = await getDonationDetails();
  const paypal = details?.paypalMeUrl ?? null;
  const bank = details?.bank ?? null;
  // Stored with or without spaces: shown in groups of four, copied without.
  const iban = bank?.iban.replace(/\s+/g, "").toUpperCase() ?? "";

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Container className="flex max-w-3xl flex-col gap-6 pt-8 pb-[72px]">
        <Card>
          <h2 className="text-xl">{t("useTitle")}</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px]">
            <li>{t("uses.events")}</li>
            <li>{t("uses.newcomers")}</li>
            <li>{t("uses.youth")}</li>
          </ul>
        </Card>

        {paypal && (
          <Card>
            <h2 className="text-xl">{t("paypalTitle")}</h2>
            <p className="mt-1.5 mb-4 text-muted">{t("paypalText")}</p>
            <a href={paypal} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "gold" })}>
              {t("paypalButton")}
            </a>
          </Card>
        )}

        {bank && (
          <Card>
            <h2 className="text-xl">{t("bankTitle")}</h2>
            <p className="mt-1.5 mb-3 text-muted">{t("bankText")}</p>
            <dl>
              <CopyValue label={t("holder")} value={bank.holder} />
              <CopyValue label={t("bank")} value={bank.bank} />
              <CopyValue label="IBAN" value={iban.replace(/(.{4})/g, "$1 ").trim()} copyText={iban} />
              {bank.bic && <CopyValue label="BIC" value={bank.bic} />}
              <CopyValue label={t("reference")} value={t("referenceValue")} />
            </dl>
          </Card>
        )}

        {!paypal && !bank && (
          <Alert tone="info">
            {t.rich("noWays", {
              contact: (chunks) => (
                <Link href="/kontakt" className="font-semibold underline">
                  {chunks}
                </Link>
              ),
            })}
          </Alert>
        )}

        <Alert tone="info">{t("noReceipt")}</Alert>
        <p className="text-[14px] text-muted">{t("statute")}</p>
      </Container>
    </>
  );
}
