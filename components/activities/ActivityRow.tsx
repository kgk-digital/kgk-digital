import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "next-intl";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/Icon";
import type { Activity } from "@/lib/content";
import { categoryClasses } from "./categoryStyles";

// One activity in a list (prototype .ev): date box, title, category, time, place.
// `action`: optional element on the right, e.g. a "Details" link (calendar page).
// Dates and times are formatted by Intl for the current language, in the
// Europe/Berlin time zone (i18n/request.ts).
export async function ActivityRow({
  activity,
  action,
}: {
  activity: Activity;
  action?: ReactNode;
}) {
  const locale = (await getLocale()) as Locale;
  const format = await getFormatter();
  const t = await getTranslations("Categories");
  const startsAt = new Date(activity.startsAt);

  return (
    <li className="flex items-center gap-4 rounded-[14px] border border-line bg-white p-3.5">
      <time
        dateTime={activity.startsAt}
        className="w-[60px] flex-none overflow-hidden rounded-card border border-line bg-brand-50 text-center"
      >
        <span className="block bg-brand-900 py-[3px] text-[11px] font-bold tracking-[0.05em] text-white uppercase">
          {/* "Dez." -> "Dez": the box is too small for the dot. */}
          {format.dateTime(startsAt, { month: "short" }).replace(".", "")}
        </span>
        <span className="block pt-0.5 pb-1 font-serif text-2xl font-bold text-brand-900">
          {format.dateTime(startsAt, { day: "numeric" })}
        </span>
      </time>

      <div className="min-w-0 flex-1">
        <h3 className="mb-[3px] text-[16.5px]">{activity.title[locale]}</h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold whitespace-nowrap ${categoryClasses[activity.category]}`}
          >
            {t(activity.category)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name="clock" className="size-3.5" />
            {format.dateTime(startsAt, { hour: "2-digit", minute: "2-digit" })}
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name="pin" className="size-3.5" />
            {activity.place[locale]}
          </span>
        </div>
      </div>
      {action && <div className="flex-none">{action}</div>}
    </li>
  );
}
