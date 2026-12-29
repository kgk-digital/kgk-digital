import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { fiscalYearLabel } from "@/domain/fees/reference";
import { Link, redirect } from "@/i18n/navigation";
import { canManageAssemblies } from "@/lib/assemblies/board";
import { getBoardDashboard, hasBoardRole } from "@/lib/board/dashboard";
import { canManageEvents } from "@/lib/events/board";
import { canEditFaq } from "@/lib/faq/board";
import { currentFiscalYear } from "@/lib/fees/today";
import { canDecideApplications } from "@/lib/membership/applications";
import { boardAccess } from "@/lib/membership/register";
import { signOut } from "../mitglied/actions";
import { DashboardView } from "./DashboardView";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardArea");
  return { title: t("title"), robots: { index: false } };
}

// Access check and data: only known per request, so it renders inside <Suspense>.
async function BoardDashboard({ locale }: { locale: string }) {
  // Per visitor: never prerendered (the Supabase client reads the clock and the cookies).
  await connection();
  // proxy.ts already checks the session and the second factor.
  // Checked again here: a page must never rely on the proxy alone.
  const access = await boardAccess();
  if (access !== "ok") return redirect({ href: access, locale });

  const t = await getTranslations("BoardArea");
  // Rights come from board_roles (never a list of e-mails in the code).
  const [managesFees, seesFees, managesEvents, decidesApplications, managesAssemblies, managesAccess, editsFaq] = await Promise.all([
    hasBoardRole("treasurer", "president"),
    hasBoardRole("treasurer", "president", "auditor"),
    canManageEvents(),
    canDecideApplications(),
    canManageAssemblies(),
    hasBoardRole("president", "vice"),
    canEditFaq(),
  ]);
  const dashboard = await getBoardDashboard({ canDecidePayments: managesFees });

  // Each tool only for those who can use it.
  const tools = [
    { href: "/vorstand/mitglieder", label: t("registerLink"), show: true },
    { href: "/vorstand/antraege", label: t("applicationsLink"), show: decidesApplications },
    { href: "/vorstand/versammlungen", label: t("assembliesLink"), show: managesAssemblies },
    { href: "/vorstand/beitraege", label: t("feesLink"), show: managesFees },
    { href: "/vorstand/erstattungen", label: t("reimbursementsLink"), show: seesFees },
    { href: "/vorstand/einstellungen", label: t("settingsLink"), show: managesFees },
    { href: "/vorstand/aktivitaeten", label: t("eventsLink"), show: managesEvents },
    { href: "/vorstand/ehrenamt", label: t("volunteeringLink"), show: managesEvents },
    { href: "/vorstand/aemter", label: t("mandatesLink"), show: managesAccess },
    { href: "/vorstand/faq", label: t("faqLink"), show: editsFaq },
  ].filter((tool) => tool.show);

  return (
    <>
      <nav aria-label={t("toolsTitle")}>
        <ul className="flex flex-wrap gap-3">
          {tools.map((tool) => (
            <li key={tool.href}>
              <Link href={tool.href} className={buttonClasses()}>
                {tool.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <DashboardView dashboard={dashboard} year={fiscalYearLabel(currentFiscalYear())} showFees={seesFees} applicationsHref={decidesApplications ? "/vorstand/antraege" : "/vorstand/mitglieder"}
        managesAssemblies={managesAssemblies} />
    </>
  );
}

// Dashboard of the board (card #84, PRD B1).
export default async function BoardAreaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardArea");
  const tMember = await getTranslations("MemberArea");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="flex flex-col gap-10 py-12">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
              <p className="mt-2 text-muted">{t("intro")}</p>
            </div>
            <form action={signOut}>
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" variant="secondary">
                {tMember("signOut")}
              </Button>
            </form>
          </div>
          <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
            <BoardDashboard locale={locale} />
          </Suspense>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
