import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { noticeDeadline } from "@/domain/rules";
import { Link } from "@/i18n/navigation";
import { getAssembly, getAttendees, getInvitationQueue } from "@/lib/assemblies/board";
import { todayInBerlin } from "@/lib/dates";
import { getRules } from "@/lib/rules";
import { summarizeAssembly } from "@/services/assemblies/summary";
import { BoardPage } from "../../BoardPage";
import { requireAssemblyManager } from "../access";
import { AssemblyForm } from "../AssemblyForm";
import { Attendance } from "../Attendance";
import { ChangeAssembly } from "../ChangeAssembly";
import { Invitation } from "../Invitation";

type Params = Promise<{ locale: string; id: string }>;

// The address is only known per request, and the menu of the site reads it: no
// placeholder to prepare at build time.
export const instant = false;

// Sending an invitation goes on after the answer, up to 80 e-mails.
export const maxDuration = 300;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardAssemblies");
  return { title: t("one"), robots: { index: false } };
}

// The id is only known per request, so it is read inside <Suspense>.
async function Assembly({ params }: { params: Params }) {
  const { locale, id } = await params;
  await requireAssemblyManager(locale);
  const t = await getTranslations("BoardAssemblies");
  const format = await getFormatter();

  const assembly = z.uuid().safeParse(id).success ? await getAssembly(id) : null;
  if (!assembly) return <Alert tone="error">{t("notFound")}</Alert>;
  const [attendees, queue, rules] = await Promise.all([getAttendees(assembly), getInvitationQueue(id), getRules()]);

  const now = new Date();
  const today = todayInBerlin(now);
  const heldOn = todayInBerlin(new Date(assembly.heldAt));
  const started = new Date(assembly.heldAt) <= now;
  const open = assembly.status === "scheduled" || assembly.status === "in_progress";
  const deadline = noticeDeadline(heldOn, rules);
  const invited = assembly.invitationSentAt !== null;

  const assemblyRules = { memberCount: assembly.memberCount ?? attendees.length, isElectionOrStatutes: assembly.values.is_election_or_statutes, isRepeat: assembly.repeatsId !== null };
  const { quorate } = summarizeAssembly(attendees, assemblyRules, rules);
  const retryUntil = new Date(`${heldOn}T12:00:00Z`);
  retryUntil.setUTCDate(retryUntil.getUTCDate() + rules.retryWithinDays);
  const date = (value: Date) => format.dateTime(value, { dateStyle: "long", timeZone: "Europe/Berlin" });

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <h2 className="text-2xl">{assembly.values.title_de}</h2>
        <p className="mt-1 text-muted">
          {format.dateTime(new Date(assembly.heldAt), { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Berlin" })}
          {" · "}{assembly.values.location}{" · "}{t(`statuses.${assembly.status}`)}
        </p>
        {assembly.repeatsId && <p className="mt-1 text-muted">{t("isSecond")}</p>}
      </div>

      {assembly.status === "cancelled" && <Alert tone="warning">{t("cancelledInfo")}</Alert>}

      {open && !invited && !started ? (
        <Card>
          <h2 className="mb-4 text-xl">{t("details")}</h2>
          <AssemblyForm id={id} assembly={assembly.values} />
        </Card>
      ) : (
        <Card>
          <h2 className="text-xl">{t("form.agenda_de")}</h2>
          <p className="mt-2 whitespace-pre-line">{assembly.values.agenda_de}</p>
        </Card>
      )}

      {assembly.status !== "cancelled" && (
        <Card>
          <h2 className="mb-3 text-xl">{t("invitation.title")}</h2>
          <Invitation
            id={id}
            deadline={deadline}
            late={today > deadline}
            sentAt={assembly.invitationSentAt}
            queue={queue}
            canSend={open && !started}
            noticeDays={rules.noticeDays}
          />
        </Card>
      )}

      {assembly.status !== "cancelled" && heldOn <= today && (
        <Attendance
          // Starts again from the saved list when the assembly is closed or reopened.
          key={assembly.status}
          id={id}
          attendees={attendees}
          assembly={assemblyRules}
          rules={{ quorumOrdinary: rules.quorumOrdinary, quorumElection: rules.quorumElection, maxProxies: rules.maxProxies }}
          canEdit={open}
          retryUntil={date(retryUntil)}
        />
      )}
      {open && heldOn > today && (
        <Card>
          <h2 className="text-xl">{t("attendance.title")}</h2>
          <p className="mt-2 text-muted">{t("attendance.later")}</p>
        </Card>
      )}

      {assembly.status === "closed" && !quorate && !assembly.repeatsId && (
        <Card>
          <h2 className="text-xl">{t("second.title")}</h2>
          <p className="mt-2">{t("second.text", { date: date(retryUntil) })}</p>
          <Link
            href={assembly.repeatedById ? `/vorstand/versammlungen/${assembly.repeatedById}` : `/vorstand/versammlungen/neu?zweite=${id}`}
            className={buttonClasses({ className: "mt-4" })}
          >
            {t(assembly.repeatedById ? "second.open" : "second.plan")}
          </Link>
        </Card>
      )}

      {assembly.status !== "cancelled" && (
        <Card>
          <h2 className="mb-3 text-xl">{t("change.title")}</h2>
          <ChangeAssembly id={id} action={assembly.status === "closed" ? "reopen" : started ? "close" : "cancel"} />
        </Card>
      )}
    </div>
  );
}

// One assembly in three steps, like the prototype (card #91, PRD B6):
// invitation, attendance with quorum, list of voters.
export default async function AssemblyPage({ params }: { params: Params }) {
  const t = await getTranslations("BoardAssemblies");
  return (
    <BoardPage back="/vorstand/versammlungen" backLabel={t("title")} title={t("one")}>
      <Assembly params={params} />
    </BoardPage>
  );
}
