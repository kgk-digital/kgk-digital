import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import type { MemberTask } from "@/lib/volunteering/member";
import { HelpButton } from "./HelpButton";

// Volunteer tasks to come, with the button to help (card #129).
export function TaskList({ tasks }: { tasks: MemberTask[] }) {
  const t = useTranslations("MemberVolunteering");
  const format = useFormatter();
  const locale = useLocale() as keyof MemberTask["title"];

  return (
    <ul className="flex flex-col gap-3">
      {tasks.map((task) => {
        const title = task.title[locale] || task.title.de;
        const event = task.event && (task.event[locale] || task.event.de);
        return (
          <li key={task.id} className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-white p-4">
            <div className="min-w-0">
              {(task.cancelled || task.signedUp) && (
                <div className="mb-1.5 flex flex-wrap gap-2">
                  {task.cancelled && <Badge tone="red">{t("cancelled")}</Badge>}
                  {task.signedUp && !task.cancelled && <Badge tone="green">{t("signedUp")}</Badge>}
                </div>
              )}
              <h3 className="text-lg">{title}</h3>
              {event && <p className="text-[14px] text-muted">{t("forEvent", { event })}</p>}
              <p className="text-[15px] text-muted">
                {format.dateTimeRange(new Date(task.startsAt), new Date(task.endsAt), {
                  dateStyle: "full",
                  timeStyle: "short",
                  timeZone: "Europe/Berlin",
                })}
                {task.location && ` · ${task.location}`}
              </p>
              {task.note && <p className="mt-1 text-[14.5px]">{task.note}</p>}
              {task.placesLeft > 0 && !task.cancelled && (
                <p className="text-[14px] text-muted">{t("placesLeft", { count: task.placesLeft })}</p>
              )}
            </div>
            {!task.cancelled && (
              <HelpButton taskId={task.id} title={title} signedUp={task.signedUp} full={task.placesLeft === 0} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
