import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";
import { listEventChoices } from "@/lib/volunteering/board";
import { BoardPage } from "../../BoardPage";
import { requireTaskManager } from "../access";
import { TaskForm } from "../TaskForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardVolunteering");
  return { title: t("new"), robots: { index: false } };
}

async function NewTask({ locale }: { locale: string }) {
  await requireTaskManager(locale);
  return (
    <Card className="max-w-3xl">
      <TaskForm events={await listEventChoices()} />
    </Card>
  );
}

export default async function NewTaskPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardVolunteering");
  return (
    <BoardPage back="/vorstand/ehrenamt" backLabel={t("title")} title={t("new")}>
      <NewTask locale={locale} />
    </BoardPage>
  );
}
