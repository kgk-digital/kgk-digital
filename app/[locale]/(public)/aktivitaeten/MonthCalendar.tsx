import { connection } from "next/server";
import type { Locale } from "next-intl";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ActivityRow } from "@/components/activities/ActivityRow";
import { categoryClasses } from "@/components/activities/categoryStyles";
import { buttonClasses } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import {
  addMonths,
  berlinDate,
  formatMonth,
  monthGrid,
  monthOf,
  parseMonth,
  placesLeft,
  type YearMonth,
} from "@/lib/calendar";
import {
  getPublicActivitiesBetween,
  type Activity,
  type ActivityCategory,
} from "@/lib/content";

// Categories a visitor can filter on. Assemblies are for members only, so
// they never appear on the public calendar (card #71: only is_public).
const publicCategories: ActivityCategory[] = [
  "sport",
  "culture",
  "youth",
  "career",
  "support",
];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function calendarHref(month: YearMonth, category: ActivityCategory | null) {
  const query = new URLSearchParams({ monat: formatMonth(month) });
  if (category) query.set("kategorie", category);
  return `/aktivitaeten?${query}`;
}

export async function MonthCalendar({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  // Today's date is read per request, never frozen in the prerendered page.
  await connection();
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("ActivitiesPage");
  const tCategory = await getTranslations("Categories");
  const format = await getFormatter();

  const today = berlinDate(new Date());
  const month = parseMonth(params.monat, monthOf(today));
  const category = publicCategories.find((c) => c === params.kategorie) ?? null;

  const weeks = monthGrid(month);
  const days = weeks.flat();
  const all = await getPublicActivitiesBetween(
    days[0].date,
    days[days.length - 1].date,
  );
  const shown = category
    ? all.filter((activity) => activity.category === category)
    : all;

  const byDay = new Map<string, Activity[]>();
  for (const activity of shown) {
    const day = berlinDate(new Date(activity.startsAt));
    byDay.set(day, [...(byDay.get(day) ?? []), activity]);
  }
  // The list under the grid: only the days of the month itself.
  const monthKey = formatMonth(month);
  const inMonth = shown.filter((activity) =>
    berlinDate(new Date(activity.startsAt)).startsWith(monthKey),
  );

  // Noon UTC: the 1st stays the 1st in every time zone.
  const monthTitle = format.dateTime(
    new Date(Date.UTC(month.year, month.month - 1, 1, 12)),
    {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  );
  // Mon..Sun in the current language (16 November 2026 is a Monday).
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    format
      .dateTime(new Date(Date.UTC(2026, 10, 16 + i, 12)), {
        weekday: "short",
        timeZone: "UTC",
      })
      .replace(".", ""),
  );
  const time = (activity: Activity) =>
    format.dateTime(new Date(activity.startsAt), {
      hour: "2-digit",
      minute: "2-digit",
    });

  const navButton = buttonClasses({ variant: "secondary", size: "sm" });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={t("monthNav")} className="flex items-center gap-2">
          <Link
            href={calendarHref(addMonths(month, -1), category)}
            className={navButton}
            aria-label={t("previousMonth")}
          >
            ←
          </Link>
          <h2
            className="min-w-[200px] text-center text-[clamp(20px,2.4vw,26px)] capitalize"
            aria-live="polite"
          >
            {monthTitle}
          </h2>
          <Link
            href={calendarHref(addMonths(month, 1), category)}
            className={navButton}
            aria-label={t("nextMonth")}
          >
            →
          </Link>
          <Link
            href={calendarHref(monthOf(today), category)}
            className={navButton}
          >
            {t("today")}
          </Link>
        </nav>

        <nav
          aria-label={t("categoryFilter")}
          className="flex flex-wrap gap-1.5"
        >
          {[null, ...publicCategories].map((c) => {
            const active = c === category;
            return (
              <Link
                key={c ?? "all"}
                href={calendarHref(month, c)}
                aria-current={active ? "true" : undefined}
                className={`rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                  active
                    ? "border-brand-900 bg-brand-900 text-white"
                    : "border-line-strong bg-white text-ink hover:border-brand-600 hover:bg-brand-50"
                }`}
              >
                {c ? tCategory(c) : t("allCategories")}
              </Link>
            );
          })}
        </nav>
      </div>

      {/*
        The grid is a visual overview. Screen readers and keyboard users get the
        same activities, with all details, in the list right below: the grid is
        hidden from them so they do not go through 35 mostly empty days.
      */}
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-panel border border-line bg-white shadow-card"
      >
        <div className="grid grid-cols-7 bg-brand-50">
          {weekdays.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-xs font-bold tracking-[0.05em] text-brand-900 uppercase"
            >
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day, index) => {
            const isToday = day.date === today;
            return (
              <div
                key={day.date}
                className={`min-h-14 border-t border-line p-1 sm:min-h-[104px] sm:p-1.5 ${index % 7 ? "border-l" : ""} ${
                  isToday ? "bg-[#fffcf0]" : day.inMonth ? "" : "bg-[#fafbfa]"
                }`}
              >
                <span
                  className={`text-[12.5px] font-semibold ${
                    isToday
                      ? "rounded-full bg-accent-red px-[7px] py-px text-white"
                      : day.inMonth
                        ? ""
                        : // Lighter than the days of the month, but 4.6:1 on the
                          // grey background: still readable (WCAG 1.4.3, card #95).
                          "text-[#6b7570]"
                  }`}
                >
                  {Number(day.date.slice(8))}
                </span>
                {byDay.get(day.date)?.map((activity) => (
                  <Link
                    key={activity.id}
                    href={`/aktivitaeten/${activity.id}`}
                    tabIndex={-1}
                    title={activity.title[locale]}
                    className={`mt-1 block h-[7px] overflow-hidden rounded-md text-[0px] hover:brightness-95 sm:h-auto sm:truncate sm:px-1.5 sm:py-[3px] sm:text-xs sm:font-medium ${categoryClasses[activity.category]}`}
                  >
                    {time(activity)} {activity.title[locale]}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <h2 className="mt-10 mb-4 text-[clamp(22px,2.6vw,28px)]">
        {t("listTitle", { month: monthTitle })}
      </h2>
      {inMonth.length > 0 ? (
        <ul className="space-y-2.5">
          {inMonth.map((activity) => {
            const left = placesLeft(activity);
            return (
              <ActivityRow
                key={activity.id}
                activity={activity}
                action={
                  <Link
                    href={`/aktivitaeten/${activity.id}`}
                    className={buttonClasses({
                      variant: "secondary",
                      size: "sm",
                    })}
                    aria-label={t("detailsFor", {
                      title: activity.title[locale],
                    })}
                  >
                    {left === 0 ? t("full") : t("details")}
                  </Link>
                }
              />
            );
          })}
        </ul>
      ) : (
        <p className="text-muted">
          {category ? t("noneInCategory") : t("none")}
        </p>
      )}
    </>
  );
}
