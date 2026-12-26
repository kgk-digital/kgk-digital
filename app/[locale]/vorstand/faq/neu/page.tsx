import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";
import { BoardPage } from "../../BoardPage";
import { requireFaqEditor } from "../access";
import { FaqForm } from "../FaqForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardFaq");
  return { title: t("new"), robots: { index: false } };
}

async function NewEntry({ locale }: { locale: string }) {
  await requireFaqEditor(locale);
  return (
    <Card className="max-w-3xl">
      <FaqForm />
    </Card>
  );
}

export default async function NewFaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardFaq");
  return (
    <BoardPage back="/vorstand/faq" backLabel={t("title")} title={t("new")}>
      <NewEntry locale={locale} />
    </BoardPage>
  );
}
