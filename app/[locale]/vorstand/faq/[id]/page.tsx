import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { getFaqValues } from "@/lib/faq/board";
import { BoardPage } from "../../BoardPage";
import { requireFaqEditor } from "../access";
import { DeleteFaq, FaqForm } from "../FaqForm";

type Params = Promise<{ locale: string; id: string }>;

// The id is only known per request.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardFaq");
  return { title: t("edit"), robots: { index: false } };
}

async function EditEntry({ params }: { params: Params }) {
  const { locale, id } = await params;
  await requireFaqEditor(locale);
  const t = await getTranslations("BoardFaq");

  const entry = z.uuid().safeParse(id).success ? await getFaqValues(id) : null;
  if (!entry) return <Alert tone="error">{t("notFound")}</Alert>;

  return (
    <>
      <Card className="max-w-3xl">
        <FaqForm id={id} entry={entry} />
      </Card>
      <section className="max-w-3xl">
        <h2 className="mb-3 text-xl">{t("delete.title")}</h2>
        <DeleteFaq id={id} />
      </section>
    </>
  );
}

export default async function EditFaqPage({ params }: { params: Params }) {
  const t = await getTranslations("BoardFaq");
  return (
    <BoardPage back="/vorstand/faq" backLabel={t("title")} title={t("edit")}>
      <EditEntry params={params} />
    </BoardPage>
  );
}
