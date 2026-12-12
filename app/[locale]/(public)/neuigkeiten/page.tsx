import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { getNews } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("NewsPage");
  return { title: t("eyebrow"), description: t("title") };
}

// News page (card #70, PRD V2), like the prototype: every news item in full,
// newest first, in a narrow column that is easy to read.
// Each article has its slug as id: the home page links to /neuigkeiten#<slug>.
export default async function NewsPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("NewsPage");
  const format = await getFormatter();
  const news = await getNews();

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} />

      <Container className="pt-8 pb-[72px]">
        {/* Narrow column (860px), like the prototype: long lines are hard to read. */}
        <div className="max-w-[860px]">
          {news.length > 0 ? (
            <div className="space-y-4">
              {news.map((item) => (
                // scroll-mt: the sticky header must not hide the title after a jump to #slug.
                <Card key={item.slug} id={item.slug} className="scroll-mt-24">
                  <article>
                    <time dateTime={item.publishedOn} className="text-[13.5px] text-muted">
                      {format.dateTime(new Date(`${item.publishedOn}T12:00:00Z`), { dateStyle: "long" })}
                    </time>
                    <h2 className="mt-1.5 mb-2.5 text-[clamp(22px,2.6vw,28px)]">{item.title[locale]}</h2>
                    <p>{item.text[locale]}</p>
                  </article>
                </Card>
              ))}
            </div>
          ) : (
            <p className="text-muted">{t("none")}</p>
          )}
        </div>
      </Container>
    </>
  );
}
