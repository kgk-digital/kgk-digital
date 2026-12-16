import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { Container } from "@/components/ui/Container";
import { MonthCalendar } from "./MonthCalendar";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ActivitiesPage");
  return { title: t("eyebrow"), description: t("lead") };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Public calendar (card #71, PRD V3): month view, category filter, list of the
// month's activities with a link to each detail page.
// The month and the category are in the URL (?monat=2027-01&kategorie=sport):
// a filtered month can be shared or bookmarked, and the page works without JavaScript.
export default async function ActivitiesPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const t = await getTranslations("ActivitiesPage");

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Container className="pt-8 pb-[72px]">
        {/* The calendar depends on the URL and on today's date: rendered per request. */}
        <Suspense
          fallback={
            <div className="h-[640px] animate-pulse rounded-panel bg-brand-50" />
          }
        >
          <MonthCalendar searchParams={searchParams} />
        </Suspense>
      </Container>
    </>
  );
}
