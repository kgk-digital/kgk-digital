import { useFormatter, useTranslations } from "next-intl";
import { Badge, type Tone } from "@/components/ui/Badge";
import { Table } from "@/components/ui/Table";
import { Link } from "@/i18n/navigation";
import type { BoardEvent } from "@/lib/events/board";
import type { EventStatus } from "@/services/events/eventForm";

const tones: Record<EventStatus, Tone> = { draft: "yellow", published: "green", cancelled: "red", completed: "grey" };

export function EventList({ events }: { events: BoardEvent[] }) {
  const t = useTranslations("BoardEvents");
  const format = useFormatter();
  if (events.length === 0) return <p className="text-muted">{t("none")}</p>;

  return (
    <Table>
      <thead>
        <tr>
          <th scope="col">{t("columns.event")}</th>
          <th scope="col">{t("columns.date")}</th>
          <th scope="col">{t("columns.visibility")}</th>
          <th scope="col">{t("columns.participants")}</th>
          <th scope="col">{t("columns.status")}</th>
        </tr>
      </thead>
      <tbody>
        {events.map((event) => (
          <tr key={event.id}>
            <td>
              <Link href={`/vorstand/aktivitaeten/${event.id}`} className="font-semibold text-brand-600 hover:underline">
                {event.title}
              </Link>
            </td>
            <td className="whitespace-nowrap">
              {format.dateTime(new Date(event.startsAt), { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" })}
            </td>
            <td>{t(event.isPublic ? "public" : "membersOnly")}</td>
            <td>{event.capacity === null ? event.taken : t("ofCapacity", { taken: event.taken, capacity: event.capacity })}</td>
            <td><Badge tone={tones[event.status]}>{t(`statuses.${event.status}`)}</Badge></td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
