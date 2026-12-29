import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Alert } from "@/components/ui/Alert";
import { Container } from "@/components/ui/Container";
import { Link, redirect } from "@/i18n/navigation";
import { canEraseMembers } from "@/lib/membership/erasure";
import { boardAccess, getRegister } from "@/lib/membership/register";
import { MemberTable } from "./MemberTable";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberRegister");
  return { title: t("title"), robots: { index: false } };
}

// Access check and data: only known per request, so it renders inside <Suspense>.
async function Register({ locale, searchParams }: { locale: string; searchParams: Promise<{ geloescht?: string }> }) {
  await connection();
  // proxy.ts already checks the session and the second factor.
  // Checked again here: a page must never rely on the proxy alone.
  const access = await boardAccess();
  if (access !== "ok") return redirect({ href: access, locale });

  const [members, canErase, query] = await Promise.all([getRegister(), canEraseMembers(), searchParams]);
  const t = await getTranslations("MemberErasure.result");
  return (
    <>
      {/* After an erasure (card #124): the person is no longer in the list. */}
      {query.geloescht === "1" && canErase && (
        <Alert tone="success" className="mb-5">
          {t("erased")}
        </Alert>
      )}
      <MemberTable members={members} canErase={canErase} />
    </>
  );
}

// Register of members for the board (card #86, PRD B3).
export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ geloescht?: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("MemberRegister");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-12">
          <Link href="/vorstand" className="text-[14px] text-brand-600 hover:underline">
            ← {t("back")}
          </Link>
          <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
          <p className="mt-2 mb-6 max-w-2xl text-muted">{t("intro")}</p>
          <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
            <Register locale={locale} searchParams={searchParams} />
          </Suspense>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
