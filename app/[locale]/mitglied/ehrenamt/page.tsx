import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Link, redirect } from "@/i18n/navigation";
import { fiscalYearLabel } from "@/domain/fees/reference";
import { getMemberTasks, getMyHours } from "@/lib/volunteering/member";
import { createClient } from "@/lib/supabase/server";
import { TaskList } from "./TaskList";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberVolunteering");
  return { title: t("title"), robots: { index: false } };
}

// Per member: only known per request, so it renders inside <Suspense>.
async function Volunteering({ locale }: { locale: string }) {
  await connection();
  const { data } = await (await createClient()).auth.getClaims();
  // proxy.ts already checks the session. Checked again here: a page must never
  // rely on the proxy alone.
  if (!data?.claims) return redirect({ href: "/anmelden", locale });

  const t = await getTranslations("MemberVolunteering");
  const [tasks, hours] = await Promise.all([getMemberTasks(), getMyHours()]);
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });

  return (
    <>
      <section aria-labelledby="tasks-title">
        <h2 id="tasks-title" className="mb-4 text-xl">{t("tasksTitle")}</h2>
        {tasks.length === 0 ? <p className="text-muted">{t("none")}</p> : <TaskList tasks={tasks} />}
      </section>
      <Card>
        <h2 className="text-xl">{t("hours.title")}</h2>
        <p className="mt-1.5 mb-4 text-muted">{t("hours.intro")}</p>
        {hours.length === 0 ? (
          <p className="text-muted">{t("hours.none")}</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {hours.map((year) => (
              <li key={year.fiscalYear}>
                <span className="font-semibold">{t("hours.year", { year: fiscalYearLabel(year.fiscalYear) })}</span>{" "}
                {t("hours.total", { hours: number.format(year.hours), tasks: year.tasks })}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

// Volunteer tasks members can sign up for (card #129, project KGK Youth).
export default async function MemberVolunteeringPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberVolunteering");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="flex flex-col gap-8 py-12">
          <div>
            <Link href="/mitglied" className="text-[14px] text-brand-600 hover:underline">
              ← {t("back")}
            </Link>
            <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
            <p className="mt-2 max-w-3xl text-muted">{t("intro")}</p>
          </div>
          <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
            <Volunteering locale={locale} />
          </Suspense>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
