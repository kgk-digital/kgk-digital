import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { listBoardFaq } from "@/lib/faq/board";
import { BoardPage } from "../BoardPage";
import { requireFaqEditor } from "./access";
import { FaqList } from "./FaqList";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardFaq");
  return { title: t("title"), robots: { index: false } };
}

async function Entries({ locale }: { locale: string }) {
  await requireFaqEditor(locale);
  const t = await getTranslations("BoardFaq");
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Link href="/vorstand/faq/neu" className={buttonClasses()}>
          {t("new")}
        </Link>
        <Link href="/faq" className={buttonClasses({ variant: "secondary" })}>
          {t("viewPage")}
        </Link>
      </div>
      <FaqList entries={await listBoardFaq()} />
    </>
  );
}

// Questions and answers of the public FAQ page (card #126).
export default async function BoardFaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardFaq");
  return (
    <BoardPage back="/vorstand" backLabel={t("back")} title={t("title")} intro={t("intro")}>
      <Entries locale={locale} />
    </BoardPage>
  );
}
