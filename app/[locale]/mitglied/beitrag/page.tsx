import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Alert } from "@/components/ui/Alert";
import { Badge, type Tone } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Table } from "@/components/ui/Table";
import type { FeeStatus, PaymentMethod, PaymentState } from "@/domain/fees/declaration";
import { fiscalYearLabel } from "@/domain/fees/reference";
import { Link, redirect } from "@/i18n/navigation";
import { getFeeRules, getFeeSettings } from "@/lib/fees/settings";
import { currentFiscalYear, getSignedInMemberId, todayInBerlin } from "@/lib/fees/session";
import { supabaseFeeStore } from "@/lib/fees/store";
import { getFeeOverview, type FeeYear } from "@/services/fees/feeService";
import { CopyValue } from "./CopyValue";
import { DeclareForm } from "./DeclareForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberFee");
  return { title: t("title"), robots: { index: false } };
}

const statusTones: Record<FeeStatus, Tone> = {
  due: "yellow",
  declared: "blue",
  confirmed: "green",
  exempt: "teal",
  excluded: "red",
  not_admitted: "grey",
  not_member: "grey",
};

const stateTones: Record<PaymentState, Tone> = { declared: "blue", confirmed: "green", rejected: "red" };

// One fiscal year: its state and, while the fee is due, the ways to pay it.
async function YearSection({ year, today, dueDate }: { year: FeeYear; today: string; dueDate: string | null }) {
  const t = await getTranslations("MemberFee");
  const format = await getFormatter();
  const { fiscalYear, status, amount, reference, paypalUrl, bankTransfer } = year;

  const euros = (cents: number) => format.number(cents / 100, { style: "currency", currency: "EUR" });
  const methods: PaymentMethod[] = [];
  if (paypalUrl) methods.push("paypal");
  if (bankTransfer) methods.push("bank_transfer");
  const dueText = methods.length === 2 ? "both" : (methods[0] ?? "none");

  return (
    <section aria-labelledby={`year-${fiscalYear}`} className="flex flex-col gap-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id={`year-${fiscalYear}`} className="text-xl">{t("yearTitle", { year: fiscalYearLabel(fiscalYear) })}</h2>
          <Badge tone={statusTones[status]}>{t(`status.${status}`)}</Badge>
        </div>
        {(status === "due" || status === "declared" || status === "confirmed") && (
          <p className="mt-3 text-3xl font-bold text-brand-900">{euros(amount)}</p>
        )}
        {status === "due" && dueDate && (
          <p className="mt-2 font-medium">
            {t("dueDate", { date: format.dateTime(new Date(`${dueDate}T12:00:00Z`), { dateStyle: "long" }) })}
          </p>
        )}
        <p className="mt-2 text-muted">{status === "due" ? t(`dueText.${dueText}`) : t(`statusText.${status}`)}</p>
      </Card>

      {status === "due" && (
        <>
          <Card>
            <h3 className="text-lg">{t("paypalTitle")}</h3>
            {paypalUrl ? (
              <>
                <p className="mt-2 text-muted">{t("paypalText")}</p>
                <a
                  href={paypalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses({ variant: "gold", className: "mt-4" })}
                >
                  {t("paypalButton", { amount: euros(amount) })}
                </a>
              </>
            ) : (
              <>
                <p id={`paypal-missing-${fiscalYear}`} className="mt-2 text-muted">{t("paypalMissing")}</p>
                {/* Disabled while payment.paypal_me_url is empty (specs § 8, step 2). */}
                <button
                  type="button"
                  disabled
                  aria-describedby={`paypal-missing-${fiscalYear}`}
                  className={buttonClasses({ variant: "gold", className: "mt-4 cursor-not-allowed opacity-50" })}
                >
                  {t("paypalButton", { amount: euros(amount) })}
                </button>
              </>
            )}
          </Card>

          <Card>
            <h3 className="text-lg">{t("transferTitle")}</h3>
            {bankTransfer ? (
              <dl className="mt-3">
                <CopyValue label={t("fields.holder")} value={bankTransfer.holder} />
                {bankTransfer.bank && <CopyValue label={t("fields.bank")} value={bankTransfer.bank} />}
                <CopyValue label={t("fields.iban")} value={bankTransfer.iban} copyText={bankTransfer.ibanCompact} />
                {bankTransfer.bic && <CopyValue label={t("fields.bic")} value={bankTransfer.bic} />}
                <CopyValue label={t("fields.amount")} value={euros(amount)} copyText={bankTransfer.amount} />
                <CopyValue label={t("fields.reference")} value={reference} />
              </dl>
            ) : (
              <p className="mt-2 text-muted">{t("transferMissing")}</p>
            )}
          </Card>

          {methods.length > 0 && (
            <Card>
              <h3 className="text-lg">{t("declareTitle")}</h3>
              <p className="mt-2 mb-4 text-muted">{t("declareText")}</p>
              <DeclareForm fiscalYear={fiscalYear} today={today} methods={methods} />
            </Card>
          )}
        </>
      )}
    </section>
  );
}

// Per member and per request: reads the session, so it renders inside <Suspense>.
async function FeeContent({ locale }: { locale: string }) {
  await connection();
  const t = await getTranslations("MemberFee");
  const format = await getFormatter();

  const memberId = await getSignedInMemberId();
  // proxy.ts already sends visitors without a session to the sign-in page.
  if (!memberId) {
    // A login account without a member record (e.g. a board account only).
    return <Alert tone="info">{t("noMember")}</Alert>;
  }

  const fiscalYear = currentFiscalYear();
  const settings = await getFeeSettings();
  const overview = await getFeeOverview(memberId, fiscalYear, {
    store: supabaseFeeStore,
    settings,
    rules: await getFeeRules(settings.dueDate),
  });
  if (!overview) redirect({ href: "/mitglied", locale });
  const { years, history } = overview!;
  const today = todayInBerlin();
  const euros = (cents: number) => format.number(cents / 100, { style: "currency", currency: "EUR" });

  return (
    <>
      {years.slice(0, -1).some((year) => year.status === "due") && <Alert tone="info">{t("earlierYears")}</Alert>}
      {years.map((year) => (
        <YearSection
          key={year.fiscalYear}
          year={year}
          today={today}
          // The due date is the one of the current fiscal year.
          dueDate={year.fiscalYear === fiscalYear ? settings.dueDate : null}
        />
      ))}

      {history.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl">{t("historyTitle")}</h2>
          <Table>
            <thead>
              <tr>
                <th>{t("history.year")}</th>
                <th>{t("history.date")}</th>
                <th>{t("history.method")}</th>
                <th>{t("history.amount")}</th>
                <th>{t("history.state")}</th>
              </tr>
            </thead>
            <tbody>
              {history.map((payment, index) => (
                <tr key={index}>
                  <td>{fiscalYearLabel(payment.fiscalYear)}</td>
                  <td>{format.dateTime(new Date(`${payment.paidOn}T12:00:00Z`), { dateStyle: "medium" })}</td>
                  <td>{t(`methods.${payment.method}`)}</td>
                  <td>{euros(payment.amount)}</td>
                  <td>
                    <Badge tone={stateTones[payment.state]}>{t(`states.${payment.state}`)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </section>
      )}
    </>
  );
}

// "Mein Beitrag" (card #82, specs § 8): what the member owes this fiscal year
// and for earlier ones, PayPal.Me, bank transfer with copyable fields,
// "Ich habe bezahlt", history.
export default async function MemberFeePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberFee");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-12">
          <div className="mx-auto flex max-w-2xl flex-col gap-6">
          <div>
            <Link href="/mitglied" className="text-[14px] text-brand-600 hover:underline">
              ← {t("back")}
            </Link>
            <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
            <p className="mt-2 text-muted">{t("intro")}</p>
          </div>
          <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
            <FeeContent locale={locale} />
          </Suspense>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
