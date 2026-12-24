import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { buttonClasses } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";
import { getFaq } from "@/lib/faq/public";
import { FaqBrowser } from "./FaqBrowser";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("FaqPage");
  return { title: t("title"), description: t("lead") };
}

// Frequently asked questions (card #126), written by the board in German,
// French and English. Missing translations show the German text.
export default async function FaqPage() {
  const locale = (await getLocale()) as "de" | "fr" | "en";
  const t = await getTranslations("FaqPage");
  const sections = await getFaq();

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Container className="flex flex-col gap-8 pt-8 pb-[72px]">
        <FaqBrowser
          sections={sections.map((section) => ({
            topic: section.topic,
            entries: section.entries.map((entry) => {
              // Only German is required: it stands in for a missing translation,
              // and the visitor is told so.
              const question = entry.question[locale];
              const answer = entry.answer[locale];
              return {
                id: entry.id,
                question: question ?? entry.question.de,
                answer: answer ?? entry.answer.de,
                questionLang: question ? undefined : "de",
                answerLang: answer ? undefined : "de",
              };
            }),
          }))}
        />
        <div className="rounded-panel border border-line bg-brand-50 p-6">
          <h2 className="text-xl">{t("askTitle")}</h2>
          <p className="mt-1.5 text-muted">{t("askText")}</p>
          <Link href="/kontakt" className={buttonClasses({ className: "mt-4" })}>
            {t("askButton")}
          </Link>
        </div>
      </Container>
    </>
  );
}
