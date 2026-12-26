import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Alert } from "@/components/ui/Alert";
import { Container } from "@/components/ui/Container";
import { Icon } from "@/components/ui/Icon";
import { checkCard } from "@/lib/membership/card";

type Params = Promise<{ locale: string; token: string }>;

// The token is only known per request: no prerendered shell (the header reads
// the path, which would block it otherwise).
export const instant = false;

// Never indexed: the address is the card.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("CardCheck");
  return { title: t("title"), robots: { index: false, follow: false } };
}

const fiscalYearLabel = (year: number) => `${year}/${String(year + 1).slice(-2)}`;

async function Result({ params }: { params: Params }) {
  await connection();
  const { token } = await params;
  const t = await getTranslations("CardCheck");

  let result: Awaited<ReturnType<typeof checkCard>> = { valid: false };
  try {
    result = await checkCard(token);
  } catch (error) {
    console.error("card check failed", error instanceof Error ? error.message : error);
    return <Alert tone="error">{t("error")}</Alert>;
  }

  if (!result.valid) {
    return (
      <div className="flex items-start gap-4 rounded-panel border border-accent-red/30 bg-white p-6">
        <Icon name="info" className="size-8 flex-none text-accent-red" />
        <div>
          <h2 className="text-xl">{t("invalid.title")}</h2>
          <p className="mt-1.5 text-muted">{t("invalid.text")}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-4 rounded-panel border border-brand-600/30 bg-white p-6">
      <Icon name="check" className="size-8 flex-none text-brand-600" />
      <div>
        <h2 className="text-xl">{t("valid.title", { year: fiscalYearLabel(result.fiscalYear) })}</h2>
        <p className="mt-1.5 text-muted">{t("valid.text", { firstName: result.firstName })}</p>
      </div>
    </div>
  );
}

// Page of the QR code on the member card (card #127): valid or not, and the
// first name. Nothing else about the person (GDPR Art. 5 (1) c).
export default async function CardCheckPage({ params }: { params: Params }) {
  const t = await getTranslations("CardCheck");
  return (
    <Container className="flex max-w-2xl flex-col gap-6 py-12">
      <h1 className="text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
      <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
        <Result params={params} />
      </Suspense>
      <p className="text-[14px] text-muted">{t("privacy")}</p>
    </Container>
  );
}
