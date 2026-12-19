import { useFormatter, useTranslations } from "next-intl";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import type { Dashboard } from "@/services/board/dashboard";

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-5">
      <dt className="text-[14px] text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-bold text-brand-900">{value}</dd>
      {hint && <dd className="mt-1 text-[13.5px] text-muted">{hint}</dd>}
    </Card>
  );
}

// Alerts and key figures of the board (card #84). `showFees`: only treasurer,
// chair and auditors see money (client decision of 17.12.2026).
// `applicationsHref`: the decisions, or the register for those who only read.
export function DashboardView({ dashboard, year, showFees, applicationsHref, managesAssemblies }: {
  dashboard: Dashboard;
  year: string;
  showFees: boolean;
  applicationsHref: string;
  managesAssemblies: boolean;
}) {
  // Where each alert leads.
  const alertLinks = { payments: "/vorstand/beitraege", applications: applicationsHref, invitation: managesAssemblies ? "/vorstand/versammlungen" : null };
  const t = useTranslations("BoardArea");
  const format = useFormatter();
  const euros = (cents: number) =>
    format.number(cents / 100, { style: "currency", currency: "EUR", trailingZeroDisplay: "stripIfInteger" });

  return (
    <>
      <section aria-labelledby="alerts-title">
        <h2 id="alerts-title" className="text-xl">{t("alertsTitle")}</h2>
        {dashboard.alerts.length === 0 && <p className="mt-2 text-muted">{t("noAlerts")}</p>}
        <ul className="mt-3 flex flex-col gap-3">
          {dashboard.alerts.map((alert) => {
            const href = alertLinks[alert.kind];
            return (
              <li key={alert.kind}>
                <Alert tone={alert.kind === "invitation" && alert.late ? "error" : "warning"}>
                  {alert.kind === "invitation"
                    ? t(alert.late ? "alerts.invitationLate" : "alerts.invitation", {
                        date: format.dateTime(new Date(`${alert.deadline}T12:00:00Z`), { dateStyle: "long" }),
                      })
                    : t(`alerts.${alert.kind}`, { count: alert.count })}{" "}
                  {href && (
                    <Link href={href} className="font-semibold underline">
                      {t(`alertLinks.${alert.kind}`)}
                    </Link>
                  )}
                </Alert>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="figures-title">
        <h2 id="figures-title" className="text-xl">{t("figuresTitle", { year })}</h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Figure label={t("figures.members")} value={format.number(dashboard.members)} hint={t("figures.membersHint")} />
          <Figure label={t("figures.active")} value={format.number(dashboard.active)} hint={t("figures.activeHint")} />
          <Figure label={t("figures.dormant")} value={format.number(dashboard.dormant)} hint={t("figures.dormantHint")} />
          <Figure label={t("figures.voters")} value={format.number(dashboard.voters)} hint={t("figures.votersHint")} />
          <Figure label={t("figures.quorumOrdinary")} value={format.number(dashboard.quorumOrdinary)} hint={t("figures.quorumHint", { fraction: dashboard.fractions.ordinary })} />
          <Figure label={t("figures.quorumElection")} value={format.number(dashboard.quorumElection)} hint={t("figures.quorumHint", { fraction: dashboard.fractions.election })} />
          {showFees && (
            <>
              <Figure label={t("figures.collected")} value={euros(dashboard.feesCollected)} />
              <Figure label={t("figures.expected")} value={euros(dashboard.feesExpected)} hint={t("figures.expectedHint")} />
            </>
          )}
        </dl>
      </section>
    </>
  );
}
