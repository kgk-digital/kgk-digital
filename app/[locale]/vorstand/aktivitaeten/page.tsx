import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { listBoardEvents } from "@/lib/events/board";
import { BoardPage } from "../BoardPage";
import { requireEventManager } from "./access";
import { EventList } from "./EventList";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardEvents");
  return { title: t("title"), robots: { index: false } };
}

async function Events({ locale }: { locale: string }) {
  await requireEventManager(locale);
  const t = await getTranslations("BoardEvents");
  return (
    <>
      <Link href="/vorstand/aktivitaeten/neu" className={buttonClasses({ className: "self-start" })}>
        {t("new")}
      </Link>
      <EventList events={await listBoardEvents()} />
    </>
  );
}

// Events of the association (card #89, PRD B5), for vice chair, sport and culture.
export default async function BoardEventsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardEvents");
  return (
    <BoardPage back="/vorstand" backLabel={t("back")} title={t("title")} intro={t("intro")}>
      <Events locale={locale} />
    </BoardPage>
  );
}
