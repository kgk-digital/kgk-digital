import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Container } from "@/components/ui/Container";
import { getStatutes } from "@/lib/content";
import { StatutesBrowser } from "./StatutesBrowser";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("StatutesPage");
  return { title: t("eyebrow"), description: t("lead") };
}

// Statute page (card #74, PRD V4): table of contents, search, an anchor per
// article (/satzung#p3) and a short summary in the visitor's language.
// Only the German text is binding: FR / EN visitors are told so.
export default async function StatutesPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("StatutesPage");
  const statutes = await getStatutes();

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Container className="pt-8 pb-[72px]">
        {locale !== "de" && (
          <Alert tone="info" className="mb-6">
            {t("germanBinding")}
          </Alert>
        )}
        {statutes ? (
          <StatutesBrowser
            articles={statutes.map((article) => ({
              id: article.id,
              title: article.title,
              summary: article.summary[locale],
              blocks: article.blocks,
            }))}
          />
        ) : (
          <Alert tone="warning">{t("unavailable")}</Alert>
        )}
        <p className="mt-6 text-sm text-muted">
          Kamerunische Gemeinschaft in Kaiserslautern e.V. · VR 30581 · Amtsgericht Kaiserslautern
        </p>
      </Container>
    </>
  );
}
