import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { categoryClasses } from "@/components/activities/categoryStyles";
import { PageHeader } from "@/components/layout/PageHeader";
import { PublicMessageForm } from "@/components/messages/PublicMessageForm";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Link } from "@/i18n/navigation";
import type { ActivityCategory } from "@/lib/content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("NewcomersPage");
  return { title: t("title"), description: t("lead") };
}

// First steps in Kaiserslautern, in the prototype order (texts in NewcomersPage.steps).
const steps: { key: string; icon: IconName; color: ActivityCategory }[] = [
  { key: "address", icon: "home", color: "sport" },
  { key: "health", icon: "shield", color: "youth" },
  { key: "bank", icon: "bank", color: "culture" },
  { key: "residence", icon: "file", color: "career" },
  { key: "university", icon: "book", color: "support" },
  { key: "community", icon: "users", color: "sport" },
];

// "New in Kaiserslautern" (card #75, PRD V5 "KGK Help & Connect"):
// first steps and a mentoring request that reaches the board.
export default async function NewcomersPage() {
  const t = await getTranslations("NewcomersPage");

  return (
    <>
      <PageHeader eyebrow="KGK Help & Connect" title={t("title")} lead={t("lead")} />
      <Container className="grid gap-6 pt-8 pb-[72px] lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section aria-labelledby="first-steps">
          <h2 id="first-steps" className="sr-only">
            {t("stepsTitle")}
          </h2>
          <ol className="grid gap-4 sm:grid-cols-2">
            {steps.map((step, index) => (
              <li key={step.key}>
                <Card className="h-full p-5">
                  <span
                    aria-hidden="true"
                    className={`mb-3 flex size-11 items-center justify-center rounded-[13px] ${categoryClasses[step.color]}`}
                  >
                    <Icon name={step.icon} className="size-[22px]" />
                  </span>
                  <h3 className="text-base">
                    {index + 1}. {t(`steps.${step.key}.title`)}
                  </h3>
                  <p className="mt-1.5 text-[14.5px] text-muted">{t(`steps.${step.key}.text`)}</p>
                </Card>
              </li>
            ))}
          </ol>
          <Alert tone="info" className="mt-4">
            {t("disclaimer")}
          </Alert>
          <p className="mt-4 text-[14.5px]">
            {t("faqText")}{" "}
            <Link href="/faq" className="font-semibold text-brand-600 underline">
              {t("faqLink")}
            </Link>
          </p>
        </section>

        <Card className="self-start" aria-labelledby="mentoring-title">
          <h2 id="mentoring-title" className="text-[clamp(21px,2.4vw,26px)]">
            {t("mentoringTitle")}
          </h2>
          <p className="mt-1 mb-4 text-[14.5px] text-muted">{t("mentoringText")}</p>
          <PublicMessageForm kind="mentoring" />
        </Card>
      </Container>
    </>
  );
}
