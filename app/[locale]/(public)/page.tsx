import Image from "next/image";
import type { Locale } from "next-intl";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ActivityRow } from "@/components/activities/ActivityRow";
import { categoryClasses } from "@/components/activities/categoryStyles";
import { joinHref } from "@/components/layout/navItems";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import {
  countUpcomingActivities,
  getLatestNews,
  getMembershipFees,
  getUpcomingActivities,
  type ActivityCategory,
} from "@/lib/content";
import logo from "@/public/logo.png";

// The 4 pillars of the association (prototype home page): category colors + icon.
const pillars: { key: string; category: ActivityCategory; icon: IconName }[] = [
  { key: "culture", category: "culture", icon: "music" },
  { key: "sport", category: "sport", icon: "ball" },
  { key: "support", category: "support", icon: "hand" },
  { key: "learning", category: "career", icon: "book" },
];

const sectionTitle = "mt-2 text-[clamp(22px,2.6vw,28px)]";

// Home page (card #70, PRD V2), like the prototype: hero, key figures, the 4
// pillars, next activities + latest news, call to join.
// <main> comes from the (public) layout.
export default async function HomePage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("HomePage");
  const format = await getFormatter();

  const [activities, upcomingCount, news, fees] = await Promise.all([
    getUpcomingActivities(4),
    countUpcomingActivities(),
    getLatestNews(3),
    getMembershipFees(),
  ]);

  // Amounts as "25 €" / "€25" depending on the language (Intl).
  const euros = (amount: number) =>
    format.number(amount, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  const figures = [
    { value: "2014", label: t("figures.founded") },
    { value: format.number(upcomingCount), label: t("figures.upcoming", { count: upcomingCount }) },
    { value: "3", label: t("figures.languages") },
    { value: euros(fees.student), label: t("figures.fee") },
  ];

  return (
    <>
      {/* Hero: dark green with the diamond pattern and a gold glow (prototype .hero). */}
      <section className="relative overflow-hidden bg-brand-900 text-white">
        <div aria-hidden="true" className="bg-diamonds absolute inset-0" />
        <div
          aria-hidden="true"
          className="absolute -top-[180px] -right-[180px] size-[620px] rounded-full bg-[radial-gradient(closest-side,rgb(236_196_52/0.22),transparent)]"
        />
        <div className="relative mx-auto grid w-full max-w-[1200px] items-center gap-10 px-4 pt-12 pb-[110px] sm:px-6 md:grid-cols-[1.25fr_1fr] md:pt-20">
          <div>
            <Eyebrow onDark>{t("hero.eyebrow")}</Eyebrow>
            <h1 className="mt-3.5 mb-4 text-[clamp(30px,4.6vw,50px)] tracking-[-0.5px] text-white">
              {t("hero.title")}
            </h1>
            <p className="max-w-[720px] text-lg text-[#d4e3d8]">{t("hero.lead")}</p>
            <div className="mt-[26px] flex flex-wrap gap-3">
              <Link href={joinHref} className={buttonClasses({ variant: "gold", className: "no-underline" })}>
                {t("hero.join")}
                <Icon name="arrow" />
              </Link>
              <Link
                href="/aktivitaeten"
                className={buttonClasses({ variant: "outline-white", className: "no-underline" })}
              >
                <Icon name="calendar" />
                {t("hero.calendar")}
              </Link>
            </div>
            {/* Colors of the Cameroonian flag. */}
            <div aria-hidden="true" className="mt-[34px] flex h-1.5 w-[150px] overflow-hidden rounded-[3px]">
              <i className="flex-1 bg-brand-600" />
              <i className="flex-1 bg-accent-red" />
              <i className="flex-1 bg-accent-gold" />
            </div>
          </div>

          {/* Logo in a white disc. First on a phone (small), on the right from md. */}
          <div className="order-first flex aspect-square w-[170px] items-center justify-center justify-self-start rounded-full bg-white shadow-[0_30px_80px_rgb(0_0_0/0.35),0_0_0_14px_rgb(255_255_255/0.06),0_0_0_28px_rgb(255_255_255/0.03)] md:order-none md:w-[min(300px,70vw)] md:justify-self-center">
            {/* alt="": decorative, the name of the association is in the heading. */}
            <Image src={logo} alt="" priority sizes="(min-width: 768px) 216px, 122px" className="h-auto w-[72%]" />
          </div>
        </div>
      </section>

      {/* Key figures, overlapping the bottom of the hero. */}
      <Container className="relative z-10 -mt-14">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-panel border border-line bg-line shadow-card md:grid-cols-4">
          {figures.map((figure) => (
            <div key={figure.label} className="flex flex-col-reverse bg-white px-6 py-[22px]">
              <dt className="text-[13.5px] text-muted">{figure.label}</dt>
              <dd className="font-serif text-[34px] leading-tight text-brand-900">{figure.value}</dd>
            </div>
          ))}
        </dl>
      </Container>

      {/* The 4 pillars. */}
      <section className="py-[72px]">
        <Container>
          <Eyebrow>{t("pillars.eyebrow")}</Eyebrow>
          <h2 className={sectionTitle}>{t("pillars.title")}</h2>
          <ul className="mt-[22px] grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((pillar) => (
              <li key={pillar.key}>
                <Card className="h-full transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-raised">
                  <div
                    className={`mb-3.5 flex size-12 items-center justify-center rounded-[14px] ${categoryClasses[pillar.category]}`}
                  >
                    <Icon name={pillar.icon} className="size-6" />
                  </div>
                  <h3 className="mb-1.5 text-base">{t(`pillars.${pillar.key}.title`)}</h3>
                  <p className="text-[14.5px] text-muted">{t(`pillars.${pillar.key}.text`)}</p>
                </Card>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Next activities and latest news, side by side from lg. */}
      <section className="pb-[72px]">
        <Container className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <div className="mb-3.5 flex items-end justify-between gap-2.5">
              <div>
                <Eyebrow>{t("activities.eyebrow")}</Eyebrow>
                <h2 className={sectionTitle}>{t("activities.title")}</h2>
              </div>
              <Link
                href="/aktivitaeten"
                className={buttonClasses({ variant: "secondary", size: "sm", className: "whitespace-nowrap no-underline" })}
              >
                {t("activities.all")}
                <Icon name="arrow" className="size-4" />
              </Link>
            </div>
            {activities.length > 0 ? (
              <ul className="space-y-2.5">
                {activities.map((activity) => (
                  <ActivityRow key={activity.id} activity={activity} />
                ))}
              </ul>
            ) : (
              <p className="text-muted">{t("activities.none")}</p>
            )}
          </div>

          <div>
            <Eyebrow>{t("news.eyebrow")}</Eyebrow>
            <h2 className={`${sectionTitle} mb-3.5`}>{t("news.title")}</h2>
            <ul className="space-y-2.5">
              {news.map((item) => (
                <li key={item.slug}>
                  {/* The title link covers the whole card (after:inset-0). */}
                  <Card className="relative p-[18px] transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-raised">
                    <time dateTime={item.publishedOn} className="text-sm text-muted">
                      {format.dateTime(new Date(`${item.publishedOn}T12:00:00Z`), { dateStyle: "long" })}
                    </time>
                    <h3 className="my-1 text-base">
                      <Link
                        href={`/neuigkeiten#${item.slug}`}
                        className="text-brand-900 no-underline after:absolute after:inset-0 hover:underline"
                      >
                        {item.title[locale]}
                      </Link>
                    </h3>
                    <p className="text-sm text-muted">{item.text[locale]}</p>
                  </Card>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* Call to join. */}
      <section className="pb-[72px]">
        <Container>
          <div className="grid items-center gap-5 rounded-panel bg-brand-900 p-7 text-white sm:p-9 md:grid-cols-[1fr_auto]">
            <div>
              <h2 className="text-[clamp(22px,2.6vw,28px)] text-white">{t("join.title")}</h2>
              <p className="mt-2 text-[#d4e3d8]">
                {t("join.text", { student: euros(fees.student), worker: euros(fees.worker) })}
              </p>
            </div>
            <Link
              href={joinHref}
              className={buttonClasses({ variant: "gold", className: "justify-self-start no-underline" })}
            >
              {t("join.button")}
              <Icon name="arrow" />
            </Link>
          </div>
        </Container>
      </section>
    </>
  );
}
