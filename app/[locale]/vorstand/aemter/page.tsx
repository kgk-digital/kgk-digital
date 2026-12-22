import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { hasLocale } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Alert } from "@/components/ui/Alert";
import { Container } from "@/components/ui/Container";
import { Link, redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { hasBoardRole } from "@/lib/board/dashboard";
import { getAccountHolders, getMandates, getRoles } from "@/lib/board/mandates";
import { todayInBerlin } from "@/lib/dates";
import { boardAccess, getRegister } from "@/lib/membership/register";
import { splitMandates, type Mandate } from "@/services/board/mandates";
import { CurrentMandates, NewMandate, SecondFactorReset } from "./MandateForms";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardMandates");
  return { title: t("title"), robots: { index: false } };
}

// Access check and data: only known per request, so it renders inside <Suspense>.
async function Mandates({ locale }: { locale: string }) {
  await connection();
  // proxy.ts already checks the session and the second factor.
  // Checked again here: a page must never rely on the proxy alone.
  const access = await boardAccess();
  if (access !== "ok") return redirect({ href: access, locale });
  const [isChair, isVice] = await Promise.all([hasBoardRole("president"), hasBoardRole("vice")]);
  if (!isChair && !isVice) return redirect({ href: "/vorstand", locale });

  const t = await getTranslations("BoardMandates");
  const format = await getFormatter();
  const language = hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
  const today = todayInBerlin();
  const [mandates, accounts, roles, register] = await Promise.all([
    getMandates(language),
    getAccountHolders(),
    isChair ? getRoles(language) : [],
    isChair ? getRegister() : [],
  ]);
  const { current, past } = splitMandates(mandates, today);
  // Only people who are in the association today.
  const eligible = register
    .filter((member) => member.status === "active" || member.status === "dormant" || member.status === "honorary")
    .map((member) => ({ id: member.id, label: `${member.lastName}, ${member.firstName}` }));

  const date = (day: string) => format.dateTime(new Date(`${day}T12:00:00Z`), { dateStyle: "medium" });
  const period = ({ startsOn, endsOn }: Mandate) =>
    endsOn
      ? t("period", { start: date(startsOn), end: date(endsOn) })
      : t(startsOn > today ? "from" : "since", { date: date(startsOn) });

  return (
    <>
      <section>
        <h2 className="text-xl">{t("currentTitle")}</h2>
        <p className="mt-1 mb-4 text-muted">{isChair ? t("handover") : t("readOnly")}</p>
        <CurrentMandates
          mandates={current.map((mandate) => ({
            id: mandate.id,
            name: mandate.memberName,
            role: mandate.role,
            period: period(mandate),
            startsOn: mandate.startsOn,
            endsOn: mandate.endsOn,
          }))}
          canEdit={isChair}
          today={today}
        />
      </section>

      {isChair && (
        <section>
          <h2 className="text-xl">{t("newTitle")}</h2>
          <p className="mt-1 mb-4 text-muted">{t("newText")}</p>
          <NewMandate members={eligible} roles={roles} today={today} />
        </section>
      )}

      <section>
        <h2 className="text-xl">{t("resetTitle")}</h2>
        <p className="mt-1 mb-4 text-muted">{t("resetText")}</p>
        <Alert tone="warning" role="note" className="mb-4">
          {t("resetCheck")}
        </Alert>
        <SecondFactorReset members={accounts} />
      </section>

      <section>
        <h2 className="mb-4 text-xl">{t("pastTitle")}</h2>
        {past.length === 0 && <p className="text-muted">{t("pastEmpty")}</p>}
        <ul className="flex flex-col gap-2">
          {past.map((mandate) => (
            <li key={mandate.id}>
              <span className="font-medium">{mandate.memberName}</span>: {mandate.role}, {period(mandate)}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

// Mandates of the board and reset of a lost second factor (card #116).
export default async function MandatesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardMandates");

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
              <Mandates locale={locale} />
            </Suspense>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
