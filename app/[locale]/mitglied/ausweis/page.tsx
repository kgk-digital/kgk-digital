import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { QrCode } from "@/components/ui/QrCode";
import { Link, redirect } from "@/i18n/navigation";
import { cardCheckUrl, getMyCard } from "@/lib/membership/card";
import { siteUrl } from "@/lib/siteUrl";
import { createClient } from "@/lib/supabase/server";
import logo from "@/public/logo.png";
import { PrintButton, RenewCard } from "./CardActions";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberCard");
  return { title: t("title"), robots: { index: false } };
}

const fiscalYearLabel = (year: number) => `${year}/${String(year + 1).slice(-2)}`;

// Per member and per request: reads the session, so it renders inside <Suspense>.
async function CardContent({ locale }: { locale: string }) {
  await connection();
  // proxy.ts already sends visitors without a session to the sign-in page.
  // Checked again here: a page must never rely on the proxy alone.
  const { data } = await (await createClient()).auth.getClaims();
  if (!data?.claims) return redirect({ href: "/anmelden", locale });

  const t = await getTranslations("MemberCard");
  const card = await getMyCard();
  if (!card) {
    return (
      <Alert tone="info">
        {t("none")}{" "}
        <Link href="/mitglied/beitrag" className="font-semibold underline">
          {t("toFee")}
        </Link>
      </Alert>
    );
  }

  const url = cardCheckUrl(await siteUrl(), locale, card.token);
  return (
    <>
      {/* The card: the only thing on the printed page. print-color-adjust keeps
          the green band, which browsers leave out when printing by default. */}
      <div className="w-full max-w-[540px] overflow-hidden rounded-[18px] border border-line bg-white shadow-card [-webkit-print-color-adjust:exact] [print-color-adjust:exact] print:shadow-none">
        <div className="flex items-center gap-3 bg-brand-900 px-5 py-3.5 text-white">
          <Image src={logo} alt="" width={40} height={40} className="rounded-full bg-white object-contain p-0.5" />
          <div className="min-w-0">
            <p className="font-serif text-lg leading-tight font-bold">KGK e.V.</p>
            {/* Official name: German in every language. */}
            <p className="truncate text-[12.5px] text-white/80">Kamerunische Gemeinschaft in Kaiserslautern e.V.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-5 px-5 py-5">
          <dl className="grid gap-y-2">
            <dt className="text-[12px] tracking-wide text-muted uppercase">{t("name")}</dt>
            <dd className="-mt-1.5 text-xl font-semibold text-ink">
              {card.firstName} {card.lastName}
            </dd>
            <dt className="text-[12px] tracking-wide text-muted uppercase">{t("validFor")}</dt>
            <dd className="-mt-1.5 font-semibold text-ink">
              {t("fiscalYear", { year: fiscalYearLabel(card.fiscalYear) })}
            </dd>
            <dt className="text-[12px] tracking-wide text-muted uppercase">{t("number")}</dt>
            <dd className="-mt-1.5 font-mono text-ink">{card.memberNumber}</dd>
            <dt className="text-[12px] tracking-wide text-muted uppercase">{t("kind")}</dt>
            <dd className="-mt-1.5 text-ink">{t(`kinds.${card.status}`)}</dd>
          </dl>
          <QrCode value={url} label={t("qrLabel")} size={168} />
        </div>
        <p className="border-t border-line px-5 py-2.5 text-[12.5px] text-muted">{t("scanHint")}</p>
      </div>

      <div className="flex flex-col gap-6 print:hidden">
        <div className="flex flex-col gap-2">
          <PrintButton />
          <p className="text-[14px] text-muted">{t("printHint")}</p>
        </div>
        <Card className="max-w-2xl">
          <h2 className="text-xl">{t("renew.title")}</h2>
          <p className="mt-1.5 mb-4 text-muted">{t("renew.text")}</p>
          <RenewCard />
        </Card>
      </div>
    </>
  );
}

// Member card (card #127): valid for the current fiscal year, checked by its QR code.
export default async function MemberCardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("MemberCard");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="flex flex-col gap-6 py-12 print:py-0">
          <div className="print:hidden">
            <Link href="/mitglied" className="text-[14px] text-brand-600 hover:underline">
              ← {t("back")}
            </Link>
            <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
            <p className="mt-2 text-muted">{t("intro")}</p>
          </div>
          <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
            <CardContent locale={locale} />
          </Suspense>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
