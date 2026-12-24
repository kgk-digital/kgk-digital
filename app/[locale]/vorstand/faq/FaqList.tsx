import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";
import { Link } from "@/i18n/navigation";
import type { BoardFaqEntry } from "@/lib/faq/board";

export function FaqList({ entries }: { entries: BoardFaqEntry[] }) {
  const t = useTranslations("BoardFaq");
  const tTopic = useTranslations("FaqPage.topics");
  if (entries.length === 0) return <p className="text-muted">{t("none")}</p>;

  return (
    <Table>
      <thead>
        <tr>
          <th scope="col">{t("columns.question")}</th>
          <th scope="col">{t("columns.topic")}</th>
          <th scope="col">{t("columns.position")}</th>
          <th scope="col">{t("columns.status")}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((entry) => (
          <tr key={entry.id}>
            <td>
              <Link href={`/vorstand/faq/${entry.id}`} className="font-semibold text-brand-600 hover:underline">
                {entry.question}
              </Link>
            </td>
            <td>{tTopic(entry.topic)}</td>
            <td>{entry.position}</td>
            <td>
              <Badge tone={entry.published ? "green" : "yellow"}>{t(entry.published ? "published" : "hidden")}</Badge>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
