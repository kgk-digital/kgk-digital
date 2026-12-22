import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { fiscalYearLabel } from "@/domain/fees/reference";
import { Link, redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { canManageFees, supabaseBoardFeeStore } from "@/lib/fees/boardStore";
import { getFeeRules, getFeeSettings } from "@/lib/fees/settings";
import { currentFiscalYear } from "@/lib/fees/today";
import { createClient } from "@/lib/supabase/server";
import { getBoardFees, type UnpaidMember } from "@/services/fees/boardFees";
import { OpenPayments } from "./OpenPayments";
import { Reminder, type ReminderText } from "./Reminder";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardFees");
  return { title: t("title"), robots: { index: false } };
}

// The reminder in every language of the site: the member's language is not
// stored, so the treasurer chooses.
async function reminderTexts(member: UnpaidMember, year: string): Promise<ReminderText[]> {
  return Promise.all(
    routing.locales.map(async (locale) => {
      const t = await getTranslations({ locale, namespace: "BoardFees.reminderText" });
      const format = await getFormatter({ locale });
      const amount = format.number(member.amount / 100, { style: "currency", currency: "EUR" });
      return {
        locale,
        language: t("language"),
        subject: t("subject", { year }),
        body: t("body", { name: member.firstName, year, amount, reference: member.reference }),
      };
    }),
  );
}

// Access check and data: only known per request, so it renders inside <Suspense>.
async function BoardFeesContent({ locale }: { locale: string }) {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  // proxy.ts already checks the session and the second factor.
  // Checked again here: a page must never rely on the proxy alone.
  if (!data?.claims) return redirect({ href: "/anmelden", locale });
  if (data.claims.aal !== "aal2") return redirect({ href: "/zwei-faktor", locale });
  if (!(await canManageFees())) return redirect({ href: "/vorstand", locale });

  const t = await getTranslations("BoardFees");
  const tFee = await getTranslations("MemberFee");
  const format = await getFormatter();
  const euros = (cents: number) => format.number(cents / 100, { style: "currency", currency: "EUR" });

  const fiscalYear = currentFiscalYear();
  const year = fiscalYearLabel(fiscalYear);
  const settings = await getFeeSettings();
  const { open, unpaid } = await getBoardFees(fiscalYear, {
    store: supabaseBoardFeeStore,
    settings,
    rules: await getFeeRules(settings.dueDate),
  });
  const unpaidWithTexts = await Promise.all(
    unpaid.map(async (member) => ({ member, texts: await reminderTexts(member, year) })),
  );

  return (
    <>
      <section>
        <h2 className="text-xl">{t("openTitle", { count: open.length })}</h2>
        <p className="mt-1 mb-4 text-muted">{t("openText")}</p>
        <OpenPayments
          payments={open.map((payment) => ({
            id: payment.id,
            memberName: payment.memberName,
            year: fiscalYearLabel(payment.fiscalYear),
            method: tFee(`methods.${payment.method}`),
            amount: euros(payment.amount),
            expectedAmount: payment.expectedAmount === null ? null : euros(payment.expectedAmount),
            paidOn: format.dateTime(new Date(`${payment.paidOn}T12:00:00Z`), { dateStyle: "medium" }),
            reference: payment.reference,
          }))}
        />
      </section>

      <section>
        <h2 className="text-xl">{t("unpaidTitle", { year, count: unpaid.length })}</h2>
        <p className="mt-1 mb-4 text-muted">{t("unpaidText")}</p>
        {unpaid.length === 0 && <p className="text-muted">{t("unpaidEmpty")}</p>}
        <ul className="flex flex-col gap-4">
          {unpaidWithTexts.map(({ member, texts }) => (
            <li key={member.memberId}>
              <Card>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-lg">{member.name}</h3>
                  <p className="font-bold text-brand-900">{euros(member.amount)}</p>
                </div>
                {member.unpaidYears > 1 && (
                  <Badge tone="red" className="mt-1">
                    {t("unpaidYears", { count: member.unpaidYears })}
                  </Badge>
                )}
                <div className="mt-3">
                  <Reminder memberId={member.memberId} name={member.name} email={member.email} texts={texts} />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

// Fees for the treasurer, with the chair as backup (card #87, PRD B4):
// confirm or reject declared payments, unpaid members, reminder text.
export default async function BoardFeesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardFees");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-12">
          <div className="mx-auto flex max-w-2xl flex-col gap-10">
            <div>
              <Link href="/vorstand" className="text-[14px] text-brand-600 hover:underline">
                ← {t("back")}
              </Link>
              <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
            </div>
            <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
              <BoardFeesContent locale={locale} />
            </Suspense>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
