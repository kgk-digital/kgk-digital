import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { listBoardTasks } from "@/lib/volunteering/board";
import { BoardPage } from "../BoardPage";
import { requireTaskManager } from "./access";
import { TaskList } from "./TaskList";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardVolunteering");
  return { title: t("title"), robots: { index: false } };
}

async function Tasks({ locale }: { locale: string }) {
  await requireTaskManager(locale);
  const t = await getTranslations("BoardVolunteering");
  return (
    <>
      <Link href="/vorstand/ehrenamt/neu" className={buttonClasses({ className: "self-start" })}>
        {t("new")}
      </Link>
      <TaskList tasks={await listBoardTasks()} />
    </>
  );
}

// Volunteer tasks (card #129), for the whole board.
export default async function BoardVolunteeringPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardVolunteering");
  return (
    <BoardPage back="/vorstand" backLabel={t("back")} title={t("title")} intro={t("intro")}>
      <Tasks locale={locale} />
    </BoardPage>
  );
}
