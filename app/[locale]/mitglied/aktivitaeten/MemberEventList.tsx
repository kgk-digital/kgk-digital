import { useFormatter, useLocale, useTranslations } from "next-intl";
import { categoryClasses } from "@/components/activities/categoryStyles";
import { Badge } from "@/components/ui/Badge";
import type { MemberEvent } from "@/lib/events/member";
import { SignUpButton } from "./SignUpButton";

// Events with sign-up button: page of the events and block on the dashboard.
export function MemberEventList({ events }: { events: MemberEvent[] }) {
  const t = useTranslations("MemberEvents");
  const tCategory = useTranslations("Categories");
  const format = useFormatter();
  const locale = useLocale() as keyof MemberEvent["title"];

  return (
    <ul className="flex flex-col gap-3">
      {events.map((event) => {
        const title = event.title[locale] || event.title.de;
        return (
          <li key={event.id} className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-white p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${categoryClasses[event.category]}`}>
                  {tCategory(event.category)}
                </span>
                {!event.isPublic && <Badge tone="teal">{t("membersOnly")}</Badge>}
                {event.cancelled && <Badge tone="red">{t("cancelled")}</Badge>}
                {event.registered && !event.cancelled && <Badge tone="green">{t("registered")}</Badge>}
              </div>
              <h3 className="mt-1.5 text-lg">{title}</h3>
              <p className="text-[15px] text-muted">
                {format.dateTime(new Date(event.startsAt), { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Berlin" })}
                {event.location && ` · ${event.location}`}
              </p>
              {event.placesLeft !== null && event.placesLeft > 0 && !event.cancelled && (
                <p className="text-[14px] text-muted">{t("placesLeft", { count: event.placesLeft })}</p>
              )}
            </div>
            {!event.cancelled && (
              <SignUpButton
                eventId={event.id}
                title={title}
                registered={event.registered}
                full={event.placesLeft === 0}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
