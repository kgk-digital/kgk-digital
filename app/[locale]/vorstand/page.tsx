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
import { canManageFees } from "@/lib/fees/boardStore";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../mitglied/actions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardArea");
  return { title: t("title"), robots: { index: false } };
}

// Access check: only known per request, so it renders inside <Suspense>.
async function BoardAccess({ locale }: { locale: string }) {
  // Per visitor: never prerendered (the Supabase client reads the clock and the cookies).
  await connection();
  const t = await getTranslations("BoardArea");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  // proxy.ts already checks the session and the second factor.
  // Checked again here: a page must never rely on the proxy alone.
  if (!claims) return redirect({ href: "/anmelden", locale });
  if (claims.aal !== "aal2") return redirect({ href: "/zwei-faktor", locale });

  // A board role today, read from board_roles (never a list of e-mails in the code).
  const { data: isBoardMember } = await supabase.rpc("is_board_member");
  if (isBoardMember !== true) return redirect({ href: "/mitglied", locale });

  return (
    <>
      <p className="mt-2 text-muted">{t("intro")}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/vorstand/mitglieder" className={buttonClasses()}>
          {t("registerLink")}
        </Link>
        {(await canManageFees()) && (
          <>
            <Link href="/vorstand/beitraege" className={buttonClasses()}>
              {t("feesLink")}
            </Link>
            <Link href="/vorstand/einstellungen" className={buttonClasses()}>
              {t("settingsLink")}
            </Link>
          </>
        )}
      </div>
    </>
  );
}

// Temporary board area (card #66): only proves that the board access works
// (session + second factor + board role). The real dashboard is card B1.
export default async function BoardAreaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardArea");
  const tMember = await getTranslations("MemberArea");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-12">
          <Card className="mx-auto max-w-md">
            <h1 className="text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
            <Suspense>
              <BoardAccess locale={locale} />
            </Suspense>
            <form action={signOut} className="mt-6">
              <input type="hidden" name="locale" value={locale} />
              <Button type="submit" variant="secondary">
                {tMember("signOut")}
              </Button>
            </form>
          </Card>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
