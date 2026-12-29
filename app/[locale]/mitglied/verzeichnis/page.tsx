import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Link, redirect } from "@/i18n/navigation";
import { getMySituation } from "@/lib/membership/dashboard";
import { getMyEntry, listDirectory } from "@/lib/membership/directory";
import { getMyProfile } from "@/lib/membership/profile";
import { createClient } from "@/lib/supabase/server";
import { DirectoryList } from "./DirectoryList";
import { EntryForm } from "./EntryForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberDirectory");
  return { title: t("title"), robots: { index: false } };
}

// Per member and per request: reads the session, so it renders inside <Suspense>.
async function DirectoryContent({ locale }: { locale: string }) {
  await connection();
  // proxy.ts already sends visitors without a session to the sign-in page.
  // Checked again here: a page must never rely on the proxy alone.
  const { data } = await (await createClient()).auth.getClaims();
  if (!data?.claims) return redirect({ href: "/anmelden", locale });

  const t = await getTranslations("MemberDirectory");
  const situation = await getMySituation();
  if (!situation || !["active", "dormant", "honorary"].includes(situation.status ?? "")) {
    return <Alert tone="info">{t("membersOnly")}</Alert>;
  }

  const [entry, people, profile] = await Promise.all([getMyEntry(), listDirectory(), getMyProfile()]);
  return (
    <>
      <Card>
        <h2 className="text-xl">{t("entry.title")}</h2>
        <p className="mt-1.5 mb-5 text-muted">{entry ? t("entry.listed") : t("entry.notListed")}</p>
        <EntryForm entry={entry} hasPhone={Boolean(profile?.phone)} />
      </Card>
      <section aria-labelledby="directory-title">
        <h2 id="directory-title" className="mb-4 text-xl">
          {t("list.title")}
        </h2>
        <DirectoryList people={people} />
      </section>
    </>
  );
}

// Directory of the members (card #128): only those who said yes, only what
// they chose to show.
export default async function DirectoryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberDirectory");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-12">
          <div className="mx-auto flex max-w-4xl flex-col gap-6">
            <div>
              <Link href="/mitglied" className="text-[14px] text-brand-600 hover:underline">
                ← {t("back")}
              </Link>
              <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
              <p className="mt-2 text-muted">{t("intro")}</p>
            </div>
            <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
              <DirectoryContent locale={locale} />
            </Suspense>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
