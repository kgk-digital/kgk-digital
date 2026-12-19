import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Container } from "@/components/ui/Container";
import { Link, redirect } from "@/i18n/navigation";
import { getMemberEvents } from "@/lib/events/member";
import { createClient } from "@/lib/supabase/server";
import { MemberEventList } from "./MemberEventList";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberEvents");
  return { title: t("title"), robots: { index: false } };
}

// Per member: only known per request, so it renders inside <Suspense>.
async function Events({ locale }: { locale: string }) {
  await connection();
  const { data } = await (await createClient()).auth.getClaims();
  // proxy.ts already checks the session. Checked again here: a page must never
  // rely on the proxy alone.
  if (!data?.claims) return redirect({ href: "/anmelden", locale });

  const t = await getTranslations("MemberEvents");
  const events = await getMemberEvents();
  if (events.length === 0) return <p className="text-muted">{t("none")}</p>;
  return <MemberEventList events={events} />;
}

// Public and members' events with sign-up (card #83, PRD M4).
export default async function MemberEventsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberEvents");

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
            <p className="mt-2 text-muted">{t("intro")}</p>
          </div>
          <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
            <Events locale={locale} />
          </Suspense>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
