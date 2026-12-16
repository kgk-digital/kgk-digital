import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../../mitglied/actions";
import { TotpForm } from "./TotpForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("TwoFactor");
  return { title: t("title"), robots: { index: false } };
}

// Supabase returns the QR code as "data:image/svg+xml;utf-8,<svg ...>" with
// the SVG not encoded: encode it so that every browser shows it.
function qrCodeSource(qrCode: string) {
  const comma = qrCode.indexOf(",");
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrCode.slice(comma + 1))}`;
}

// Per visitor (session, factors): never prerendered, so it renders inside <Suspense>.
async function TwoFactorStep({ locale }: { locale: string }) {
  await connection();
  const t = await getTranslations("TwoFactor");
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) return redirect({ href: "/anmelden", locale });

  const { data: isBoardMember } = await supabase.rpc("is_board_member");
  const home = isBoardMember === true ? "/vorstand" : "/mitglied";

  // Second factor already given in this session.
  if (claims.aal === "aal2") return redirect({ href: home, locale });

  // `totp` only lists the verified factors.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verified = factors?.totp[0];

  // Already set up: ask for the code.
  if (verified) {
    return (
      <>
        <p className="mt-2 mb-6 text-muted">{t("introVerify")}</p>
        <TotpForm factorId={verified.id} />
        <p className="mt-6 text-[13.5px] text-muted">{t("lostDevice")}</p>
      </>
    );
  }

  // Not on the board and no 2FA set up: nothing to do here.
  if (isBoardMember !== true) return redirect({ href: "/mitglied", locale });

  // First time for a board member: set up the authenticator app.
  // A setup left half-way (page closed before the code) is removed first, so
  // only the QR code shown now can be confirmed.
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }
  const { data: enrolled, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    // Name shown in the authenticator app.
    issuer: "KGK e.V.",
    friendlyName: "KGK e.V.",
  });
  if (error || !enrolled) {
    console.error("2fa: setup failed", error?.code, error?.message);
    return <Alert tone="error">{t("error")}</Alert>;
  }

  return (
    <>
      <p className="mt-2 mb-6 text-muted">{t("introEnroll")}</p>
      <ol className="mb-6 flex list-decimal flex-col gap-4 pl-5">
        <li>{t("step1")}</li>
        <li>
          {t("step2")}
          {/* A data URL made by Supabase: next/image has nothing to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qrCodeSource(enrolled.totp.qr_code)}
            alt={t("qrAlt")}
            width={180}
            height={180}
            className="mt-3 rounded-field border border-line bg-white p-2"
          />
          <p className="mt-3 text-[13.5px] text-muted">{t("secretLabel")}</p>
          <code className="mt-1 block font-mono text-[13.5px] break-all">{enrolled.totp.secret}</code>
        </li>
        <li>{t("step3")}</li>
      </ol>
      <TotpForm factorId={enrolled.id} />
    </>
  );
}

// Second step of the sign-in (card #66, specs § 6). Required for every member
// with a board role: set up once with an authenticator app, then a 6-digit
// code at each sign-in. The confirm route and proxy.ts send people here.
export default async function TwoFactorPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("TwoFactor");

  return (
    <Container className="py-12">
      <Card className="mx-auto max-w-md">
        <h1 className="text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
        <Suspense>
          <TwoFactorStep locale={locale} />
        </Suspense>
        <form action={signOut} className="mt-6 border-t border-line pt-4">
          <input type="hidden" name="locale" value={locale} />
          <Button type="submit" variant="secondary" size="sm">
            {t("signOut")}
          </Button>
        </form>
      </Card>
    </Container>
  );
}
