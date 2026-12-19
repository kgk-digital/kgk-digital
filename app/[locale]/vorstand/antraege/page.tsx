import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { canDecideApplications, getOpenApplications, getPastAssemblies } from "@/lib/membership/applications";
import { boardAccess } from "@/lib/membership/register";
import { BoardPage } from "../BoardPage";
import { ApplicationList } from "./ApplicationList";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardApplications");
  return { title: t("title"), robots: { index: false } };
}

async function Applications({ locale }: { locale: string }) {
  await connection();
  // proxy.ts already checks the session and the second factor.
  // Checked again here: a page must never rely on the proxy alone.
  const access = await boardAccess();
  if (access !== "ok") return redirect({ href: access, locale });
  if (!(await canDecideApplications())) return redirect({ href: "/vorstand", locale });

  const [applications, assemblies] = await Promise.all([getOpenApplications(), getPastAssemblies()]);
  return <ApplicationList applications={applications} assemblies={assemblies} />;
}

// Decision of the assembly about applications (card #85, PRD B2), recorded by
// the chair or the secretary general.
export default async function ApplicationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardApplications");
  return (
    <BoardPage back="/vorstand" backLabel={t("back")} title={t("title")} intro={t("intro")}>
      <Applications locale={locale} />
    </BoardPage>
  );
}
