import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { categoryClasses } from "@/components/activities/categoryStyles";
import { PageHeader } from "@/components/layout/PageHeader";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import { getBoard, getProjects, type ActivityCategory } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AboutPage");
  return { title: t("eyebrow"), description: t("lead") };
}

// The 4 principles of the association (statute § 2), each with an icon.
const principles: { key: string; icon: IconName }[] = [
  { key: "nonProfit", icon: "shield" },
  { key: "neutral", icon: "globe" },
  { key: "trilingual", icon: "users" },
  { key: "cooperation", icon: "hand" },
];

// Colors of the project numbers, in the prototype order.
const projectColors: ActivityCategory[] = ["career", "youth", "support", "culture", "sport"];

const sectionTitle = "mt-12 text-[clamp(22px,2.6vw,28px)]";
const hoverCard = "transition-[transform,box-shadow] duration-200 hover:-translate-y-[3px] hover:shadow-raised";

// "Armand Sigahnou" -> "AS", shown in the round avatar.
const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("");

// About us page (card #70, PRD V2), like the prototype: mission and principles,
// the board, the projects, a link to the statutes.
export default async function AboutPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("AboutPage");
  const [board, projects] = await Promise.all([getBoard(), getProjects()]);

  return (
    <>
      {/* Official name: German in every language (legal data). */}
      <PageHeader eyebrow={t("eyebrow")} title="Kamerunische Gemeinschaft in Kaiserslautern e.V." lead={t("lead")} />

      <Container className="pt-10 pb-[72px]">
        <div className="grid gap-[18px] md:grid-cols-2">
          <Card>
            <h2 className="text-[clamp(22px,2.6vw,28px)]">{t("mission.title")}</h2>
            <p className="mt-3">{t("mission.text")}</p>
            <p className="mt-3 text-[13.5px] text-muted">
              {t("mission.basis")}{" "}
              <Link href="/satzung" className="text-brand-600">
                {t("mission.statuteLink")}
              </Link>
            </p>
          </Card>

          <Card>
            <h2 className="text-[clamp(22px,2.6vw,28px)]">{t("principles.title")}</h2>
            <ul className="mt-2">
              {principles.map((principle) => (
                <li key={principle.key} className="flex items-center gap-2.5 py-[7px]">
                  <Icon name={principle.icon} className="size-5 text-brand-900" />
                  {t(`principles.${principle.key}`)}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <h2 className={sectionTitle}>{t("board.title")}</h2>
        <ul className="mt-4 grid gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
          {board.map((member) => (
            <li key={member.name}>
              <Card className={`flex h-full items-center gap-3.5 p-[18px] ${hoverCard}`}>
                <span
                  aria-hidden="true"
                  className="flex size-[54px] flex-none items-center justify-center rounded-full bg-brand-100 font-serif text-lg font-bold text-brand-900"
                >
                  {initials(member.name)}
                </span>
                <span>
                  <span className="block font-bold">{member.name}</span>
                  <span className="block text-[13.5px] text-muted">{member.role[locale]}</span>
                </span>
              </Card>
            </li>
          ))}
        </ul>
        <p className="mt-2.5 text-[13.5px] text-muted">{t("board.note")}</p>

        <h2 className={sectionTitle}>{t("projects.title")}</h2>
        <ol className="mt-4 grid gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project, index) => (
            <li key={project.name}>
              <Card className={`h-full ${hoverCard}`}>
                <span
                  aria-hidden="true"
                  className={`mb-2.5 inline-block rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${categoryClasses[projectColors[index % projectColors.length]]}`}
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="text-base">{project.name}</h3>
                <p className="mt-1.5 text-[13.5px] text-muted">{project.description[locale]}</p>
              </Card>
            </li>
          ))}
        </ol>

        <Card className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className={`flex size-12 flex-none items-center justify-center rounded-[14px] ${categoryClasses.sport}`}>
              <Icon name="book" className="size-6" />
            </span>
            <div>
              <h2 className="text-base">{t("statutes.title")}</h2>
              <p className="text-[13.5px] text-muted">{t("statutes.text")}</p>
            </div>
          </div>
          <Link href="/satzung" className={buttonClasses({ className: "no-underline" })}>
            {t("statutes.button")}
            <Icon name="arrow" />
          </Link>
        </Card>
      </Container>
    </>
  );
}
