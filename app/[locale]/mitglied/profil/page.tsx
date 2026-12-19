import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { feeCategories } from "@/domain/membership/application";
import { Link, redirect } from "@/i18n/navigation";
import { getMembershipFees } from "@/lib/content";
import { getMyProfile } from "@/lib/membership/profile";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "./ProfileForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberProfile");
  return { title: t("title"), robots: { index: false } };
}

// Per member and per request: reads the session, so it renders inside <Suspense>.
async function ProfileContent({ locale }: { locale: string }) {
  await connection();
  // proxy.ts already sends visitors without a session to the sign-in page.
  // Checked again here: a page must never rely on the proxy alone.
  const { data } = await (await createClient()).auth.getClaims();
  if (!data?.claims) return redirect({ href: "/anmelden", locale });

  const t = await getTranslations("MemberProfile");
  const profile = await getMyProfile();
  // A login account without a member record.
  if (!profile) return <Alert tone="info">{t("noMember")}</Alert>;

  const tJoin = await getTranslations("JoinPage");
  const format = await getFormatter();
  const amounts = await getMembershipFees();
  const { email, birthDate, ...editable } = profile;

  return (
    <>
      <Card>
        <ProfileForm
          profile={editable}
          fees={feeCategories.map((code) => ({
            code,
            label: tJoin(`fee.${code}`),
            amount: format.number(amounts[code], { style: "currency", currency: "EUR", maximumFractionDigits: 0 }),
          }))}
        />
      </Card>

      <Card>
        <h2 className="text-xl">{t("fixedTitle")}</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
          <dt className="text-muted">{tJoin("fields.email")}</dt>
          <dd className="break-words">{email}</dd>
          <dt className="text-muted">{tJoin("fields.birthDate")}</dt>
          <dd>{format.dateTime(new Date(`${birthDate}T12:00:00Z`), { dateStyle: "long" })}</dd>
        </dl>
        <p className="mt-3 text-[14.5px] text-muted">{t("fixedText")}</p>
      </Card>
    </>
  );
}

// "Mein Profil" (card #80, PRD M5): the member corrects their own data (GDPR)
// and changes their fee category.
export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberProfile");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-12">
          <div className="mx-auto flex max-w-2xl flex-col gap-6">
            <div>
              <Link href="/mitglied" className="text-[14px] text-brand-600 hover:underline">
                ← {t("back")}
              </Link>
              <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
              <p className="mt-2 text-muted">{t("intro")}</p>
            </div>
            <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
              <ProfileContent locale={locale} />
            </Suspense>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
