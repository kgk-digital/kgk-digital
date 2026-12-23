import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { categoryClasses } from "@/components/activities/categoryStyles";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Icon } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import { berlinDate, formatMonth, monthOf, placesLeft } from "@/lib/calendar";
import { getPublicActivity } from "@/lib/content";
import { GuestSignUpForm } from "./GuestSignUpForm";

type Params = Promise<{ locale: string; id: string }>;

// The whole page depends on the activity: no placeholder to show first. A
// blocking route also keeps a real 404 status for an unknown or members-only id.
export const instant = false;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const locale = (await getLocale()) as Locale;
  const activity = await getPublicActivity(id);
  if (!activity) return {};
  return {
    title: activity.title[locale],
    description: activity.description[locale],
  };
}

// Detail of a public activity (card #71): date, time, place, description and
// places left. Members-only activities answer 404, like an unknown id.
// Visitors without an account sign up with the guest form (card #72).
export default async function ActivityPage({ params }: { params: Params }) {
  const { id } = await params;
  const activity = await getPublicActivity(id);
  if (!activity) notFound();

  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("ActivityPage");
  const tCategory = await getTranslations("Categories");
  const format = await getFormatter();

  // "Still to come" depends on the time of the request, not of the cache.
  await connection();
  const startsAt = new Date(activity.startsAt);
  const upcoming = startsAt > new Date();
  const left = placesLeft(activity);
  const month = formatMonth(monthOf(berlinDate(startsAt)));
  const filled = activity.capacity
    ? Math.min(100, (activity.registrations / activity.capacity) * 100)
    : 0;

  return (
    <Container className="pt-8 pb-[72px]">
      <div className="max-w-[760px]">
        <Link
          href={`/aktivitaeten?monat=${month}`}
          className="text-sm font-semibold text-brand-600 underline underline-offset-2 hover:text-brand-900"
        >
          ← {t("back")}
        </Link>

        <Card className="mt-4">
          <article>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${categoryClasses[activity.category]}`}
            >
              {tCategory(activity.category)}
            </span>
            <h1 className="mt-3 mb-4 text-[clamp(28px,4vw,40px)]">
              {activity.title[locale]}
            </h1>

            <dl className="grid gap-2 text-[15px] text-muted">
              <div className="flex items-center gap-2">
                <dt>
                  <Icon name="calendar" />
                  <span className="sr-only">{t("date")}</span>
                </dt>
                <dd>
                  <time dateTime={activity.startsAt}>
                    {format.dateTime(startsAt, { dateStyle: "full" })}
                  </time>
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <dt>
                  <Icon name="clock" />
                  <span className="sr-only">{t("time")}</span>
                </dt>
                <dd>
                  {format.dateTime(startsAt, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </dd>
              </div>
              <div className="flex items-center gap-2">
                <dt>
                  <Icon name="pin" />
                  <span className="sr-only">{t("place")}</span>
                </dt>
                <dd>{activity.place[locale]}</dd>
              </div>
            </dl>

            <p className="mt-5">{activity.description[locale]}</p>

            <div className="mt-6 rounded-card border border-line bg-page p-4">
              {left === null ? (
                <p>{t("noLimit")}</p>
              ) : (
                <>
                  <p className="font-semibold text-brand-900">
                    {left === 0
                      ? t("full")
                      : t("placesLeft", { left, capacity: activity.capacity! })}
                  </p>
                  {/* Decorative: the sentence above already gives the numbers. */}
                  <div
                    aria-hidden="true"
                    className="mt-2 h-2 overflow-hidden rounded-full bg-brand-100"
                  >
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: `${filled}%` }}
                    />
                  </div>
                </>
              )}
              {left !== 0 && upcoming && (
                <p className="mt-3">
                  <Link href="/mitglied/aktivitaeten" className="font-semibold text-brand-600 underline">
                    {t("memberSignUp")}
                  </Link>
                </p>
              )}
            </div>
          </article>
        </Card>

        {/* Guests sign up only where places are counted (card #72). Still
            rendered when full: the guest who took the last place keeps the
            confirmation after the page is refreshed. */}
        {left !== null && upcoming && (
          <GuestSignUpForm eventId={activity.id} full={left === 0} />
        )}
      </div>
    </Container>
  );
}
