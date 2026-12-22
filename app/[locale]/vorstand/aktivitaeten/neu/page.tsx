import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";
import { BoardPage } from "../../BoardPage";
import { requireEventManager } from "../access";
import { EventForm } from "../EventForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardEvents");
  return { title: t("new"), robots: { index: false } };
}

async function NewEvent({ locale }: { locale: string }) {
  await requireEventManager(locale);
  return (
    <Card className="max-w-3xl">
      <EventForm />
    </Card>
  );
}

export default async function NewEventPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardEvents");
  return (
    <BoardPage back="/vorstand/aktivitaeten" backLabel={t("title")} title={t("new")}>
      <NewEvent locale={locale} />
    </BoardPage>
  );
}
