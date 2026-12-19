import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Link, redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberArea");
  return { title: t("title"), robots: { index: false } };
}

// Reads the session: only known per request, so it renders inside <Suspense>.
async function SignedInAs({ locale }: { locale: string }) {
  // Per visitor: never prerendered (the Supabase client reads the clock and the cookies).
  await connection();
  const t = await getTranslations("MemberArea");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  // proxy.ts already sends visitors without a session to the sign-in page.
  // Checked again here: a page must never rely on the proxy alone.
  if (!data?.claims) redirect({ href: "/anmelden", locale });

  return <p className="mt-2 text-muted">{t("signedInAs", { email: String(data?.claims.email ?? "") })}</p>;
}

// Temporary member area (card #66): only proves that sign-in and sign-out work.
// The real dashboard comes with card M2 (status, right to vote, next assembly).
export default async function MemberAreaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberArea");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-12">
          <Card className="mx-auto max-w-md">
            <h1 className="text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
            <Suspense>
              <SignedInAs locale={locale} />
            </Suspense>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/mitglied/beitrag" className={buttonClasses()}>
                {t("feeLink")}
              </Link>
              <Link href="/mitglied/profil" className={buttonClasses()}>
                {t("profileLink")}
              </Link>
            </div>
            <form action={signOut} className="mt-6">
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" variant="secondary">
                {t("signOut")}
              </Button>
            </form>
          </Card>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
