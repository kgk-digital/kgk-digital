import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getFormatter, getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Link, redirect } from "@/i18n/navigation";
import { getSettings, getSettingsHistory } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { DonationsForm } from "./DonationsForm";
import { SettingsForm, type SettingsField } from "./SettingsForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardSettings");
  return { title: t("title"), robots: { index: false } };
}

// Settings with a text in BoardSettings.history.keys.
const historyKeys = [
  "fee.student",
  "fee.worker",
  "fee.due_date",
  "payment.paypal_me_url",
  "payment.bank",
  "payment.reference_template",
  "payment.donations",
] as const;
type HistoryKey = (typeof historyKeys)[number];

// next-intl reads a dot in a key as a level: fee.student → fee_student.
const textKey = (key: HistoryKey) => key.replace(".", "_") as "fee_student";

// Access check and data: only known per request, so it renders inside <Suspense>.
async function SettingsContent({ locale }: { locale: string }) {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();

  // proxy.ts already checks the session and the second factor.
  // Checked again here: a page must never rely on the proxy alone.
  if (!data?.claims) return redirect({ href: "/anmelden", locale });
  if (data.claims.aal !== "aal2") return redirect({ href: "/zwei-faktor", locale });

  // Same roles as the policy settings_update: treasurer, chair as backup.
  const { data: canEdit } = await supabase.rpc("has_board_role", { role_codes: ["treasurer", "president"] });
  if (canEdit !== true) return redirect({ href: "/vorstand", locale });

  const t = await getTranslations("BoardSettings");
  const format = await getFormatter();
  const [settings, history] = await Promise.all([getSettings(), getSettingsHistory(10)]);
  const euros = (value: number) => format.number(value, { minimumFractionDigits: 2, useGrouping: false });
  const bank = settings["payment.bank"];

  const groups: { group: "fees" | "paypal" | "bank"; fields: SettingsField[] }[] = [
    {
      group: "fees",
      fields: [
        { name: "student", value: euros(settings["fee.student"].amount), inputMode: "decimal" },
        { name: "worker", value: euros(settings["fee.worker"].amount), inputMode: "decimal" },
        { name: "dueDate", value: settings["fee.due_date"] ?? "", type: "date", hint: true },
        { name: "referenceTemplate", value: settings["payment.reference_template"], hint: true },
      ],
    },
    {
      group: "paypal",
      fields: [{ name: "paypalMeUrl", value: settings["payment.paypal_me_url"], type: "url", hint: true }],
    },
    {
      group: "bank",
      fields: [
        { name: "holder", value: bank?.holder ?? "" },
        { name: "bank", value: bank?.bank ?? "" },
        { name: "iban", value: bank?.iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim() ?? "" },
        { name: "bic", value: bank?.bic ?? "" },
      ],
    },
  ];

  return (
    <>
      {groups.map(({ group, fields }) => (
        <Card key={group}>
          <h2 className="text-xl">{t(`groups.${group}`)}</h2>
          <p className="mt-1 mb-5 text-muted">{t(`texts.${group}`)}</p>
          <SettingsForm group={group} fields={fields} />
        </Card>
      ))}
      <Card>
        <h2 className="text-xl">{t("groups.donations")}</h2>
        <p className="mt-1 mb-5 text-muted">{t("texts.donations")}</p>
        <DonationsForm paypal={settings["payment.donations"].paypal} bank={settings["payment.donations"].bank} />
      </Card>

      <section>
        <h2 className="text-xl">{t("history.title")}</h2>
        {history.length === 0 && <p className="mt-2 text-muted">{t("history.empty")}</p>}
        <ul className="mt-3 flex flex-col gap-2">
          {history.map((change) => {
            const key = historyKeys.find((known) => known === change.key);
            return (
              <li key={change.id} className="text-[15px]">
                <b>{key ? t(`history.keys.${textKey(key)}`) : change.key}</b>{" "}
                <span className="text-muted">
                  {t("history.line", {
                    date: format.dateTime(new Date(change.at), { dateStyle: "medium", timeStyle: "short" }),
                    name: change.by ?? t("history.unknown"),
                  })}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

// Settings of the association (card #92, PRD B7): fees, due date, PayPal.Me,
// bank details. A change is valid at once and stays in the history.
export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardSettings");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-12">
          <div className="mx-auto flex max-w-2xl flex-col gap-8">
            <div>
              <Link href="/vorstand" className="text-[14px] text-brand-600 hover:underline">
                ← {t("back")}
              </Link>
              <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
              <p className="mt-2 text-muted">{t("intro")}</p>
            </div>
            <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>
              <SettingsContent locale={locale} />
            </Suspense>
          </div>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
