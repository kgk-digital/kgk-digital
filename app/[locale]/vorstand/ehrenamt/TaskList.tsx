import { useFormatter, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";
import { Link } from "@/i18n/navigation";
import type { BoardTask } from "@/lib/volunteering/board";

export function TaskList({ tasks }: { tasks: BoardTask[] }) {
  const t = useTranslations("BoardVolunteering");
  const format = useFormatter();
  if (tasks.length === 0) return <p className="text-muted">{t("none")}</p>;

  return (
    <Table>
      <thead>
        <tr>
          <th scope="col">{t("columns.task")}</th>
          <th scope="col">{t("columns.date")}</th>
          <th scope="col">{t("columns.helpers")}</th>
          <th scope="col">{t("columns.status")}</th>
        </tr>
      </thead>
      <tbody>
        {tasks.map((task) => (
          <tr key={task.id}>
            <td>
              <Link href={`/vorstand/ehrenamt/${task.id}`} className="font-semibold text-brand-600 hover:underline">
                {task.title}
              </Link>
            </td>
            <td className="whitespace-nowrap">
              {format.dateTime(new Date(task.startsAt), { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" })}
            </td>
            <td>{t("ofNeeded", { taken: task.taken, needed: task.needed })}</td>
            <td>
              {task.cancelled ? (
                <Badge tone="red">{t("statuses.cancelled")}</Badge>
              ) : new Date(task.startsAt) < new Date() ? (
                <Badge tone="grey">{t("statuses.past")}</Badge>
              ) : task.taken >= task.needed ? (
                <Badge tone="green">{t("statuses.full")}</Badge>
              ) : (
                <Badge tone="yellow">{t("statuses.open")}</Badge>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
