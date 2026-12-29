import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Badge, type Tone } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { fiscalYearLabel } from "@/domain/fees/reference";
import type { MemberStatus } from "@/domain/rules";
import { Link } from "@/i18n/navigation";
import type { NextAssembly } from "@/lib/assemblies/next";
import type { MemberSituation } from "@/lib/membership/dashboard";

const statusTones: Record<MemberStatus | "later", Tone> = {
  active: "green",
  dormant: "yellow",
  honorary: "teal",
  pending: "blue",
  rejected: "grey",
  excluded: "red",
  later: "grey",
};

// Status, voting right, attendance and next assembly of one member (card #79).
export function MemberDashboard({
  situation,
  assembly,
  groupLink,
}: {
  situation: MemberSituation;
  assembly: NextAssembly | null;
  groupLink: string | null; // WhatsApp group of the members, when the board has set it
}) {
  const t = useTranslations("MemberArea");
  const tStatus = useTranslations("MemberRegister.statuses");
  const format = useFormatter();
  const locale = useLocale() as keyof NextAssembly["title"];

  const status = situation.status ?? "later";
  // Voting and attendance only mean something for admitted members.
  const isMember = status === "active" || status === "dormant" || status === "honorary";
  const canVote = situation.votingRight === "allowed";

  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl">{t("status.title")}</h2>
          <Badge tone={statusTones[status]}>{tStatus(status)}</Badge>
        </div>
        <p className="mt-1 text-[14px] text-muted">{t("year", { year: fiscalYearLabel(situation.fiscalYear) })}</p>
        <p className="mt-3">{t(`status.${status}`)}</p>
        {status === "dormant" && (
          <Link href="/mitglied/beitrag" className={buttonClasses({ className: "mt-4" })}>
            {t("status.pay")}
          </Link>
        )}
      </Card>

      {isMember && (
        <>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl">{t("vote.title")}</h2>
              <Badge tone={canVote ? "green" : "grey"}>{t(canVote ? "vote.yes" : "vote.no")}</Badge>
            </div>
            <p className="mt-3">{t(`vote.${situation.votingRight}`)}</p>
          </Card>

          <Card>
            <h2 className="text-xl">{t("attendance.title")}</h2>
            <p className="mt-3 text-2xl font-bold text-brand-900">
              {t("attendance.value", { attended: situation.assembliesAttended, held: situation.assembliesHeld })}
            </p>
            <p className="mt-1 text-muted">{t(situation.assembliesHeld === 0 ? "attendance.none" : "attendance.text")}</p>
          </Card>

          <Card>
            <h2 className="text-xl">{t("assembly.title")}</h2>
            {assembly ? (
              <>
                <p className="mt-3 font-semibold text-brand-900">{assembly.title[locale] || assembly.title.de}</p>
                <p className="mt-1">
                  {format.dateTime(new Date(assembly.heldAt), {
                    dateStyle: "full",
                    timeStyle: "short",
                    timeZone: "Europe/Berlin",
                  })}
                </p>
                {assembly.location && <p className="mt-1 text-muted">{assembly.location}</p>}
              </>
            ) : (
              <p className="mt-3 text-muted">{t("assembly.none")}</p>
            )}
          </Card>

          {groupLink && (
            <Card>
              <h2 className="text-xl">{t("group.title")}</h2>
              <p className="mt-3 text-muted">{t("group.text")}</p>
              <a
                href={groupLink}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses({ variant: "secondary", className: "mt-4" })}
              >
                {t("group.button")}
              </a>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
