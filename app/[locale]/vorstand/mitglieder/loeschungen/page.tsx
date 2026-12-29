import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Table } from "@/components/ui/Table";
import { listErasures } from "@/lib/membership/erasure";
import { BoardPage } from "../../BoardPage";
import { requireEraser } from "../access";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberErasure.log");
  return { title: t("title"), robots: { index: false } };
}

async function Erasures({ locale }: { locale: string }) {
  await requireEraser(locale);
  const t = await getTranslations("MemberErasure.log");
  const format = await getFormatter();
  const erasures = await listErasures();
  if (erasures.length === 0) return <p className="text-muted">{t("none")}</p>;

  const day = (iso: string) => format.dateTime(new Date(`${iso}T00:00:00Z`), { dateStyle: "medium", timeZone: "UTC" });
  return (
    <Table>
      <thead>
        <tr>
          <th scope="col">{t("requestReceivedOn")}</th>
          <th scope="col">{t("erasedAt")}</th>
          <th scope="col">{t("erasedBy")}</th>
        </tr>
      </thead>
      <tbody>
        {erasures.map((erasure) => (
          <tr key={erasure.id}>
            <td>{day(erasure.requestReceivedOn)}</td>
            <td>
              {format.dateTime(new Date(erasure.erasedAt), { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" })}
            </td>
            <td>{erasure.erasedBy ?? t("unknown")}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

// Log of the erasures (card #124): when, on which request, by whom. Never
// who was erased.
export default async function ErasuresPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberErasure.log");
  const tBack = await getTranslations("MemberErasure");
  return (
    <BoardPage back="/vorstand/mitglieder" backLabel={tBack("backToRegister")} title={t("title")} intro={t("intro")}>
      <Erasures locale={locale} />
    </BoardPage>
  );
}
