import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { getErasureCandidate } from "@/lib/membership/erasure";
import { BoardPage } from "../../../BoardPage";
import { requireEraser } from "../../access";
import { EraseForm } from "./EraseForm";

type Params = Promise<{ locale: string; id: string }>;

// The id is only known per request.
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MemberErasure");
  return { title: t("title"), robots: { index: false } };
}

async function Erasure({ params }: { params: Params }) {
  const { locale, id } = await params;
  await requireEraser(locale);
  const t = await getTranslations("MemberErasure");

  const member = z.uuid().safeParse(id).success ? await getErasureCandidate(id) : null;
  if (!member) return <Alert tone="error">{t("result.not_found")}</Alert>;
  if (member.anonymised) return <Alert tone="info">{t("result.already")}</Alert>;

  const name = `${member.firstName} ${member.lastName}`;
  // Said at once, not only after the click: the database would refuse it.
  if (member.boardMember) {
    return (
      <div className="flex max-w-3xl flex-col gap-4">
        <Alert tone="error">
          {name}: {t("result.board_member")}
        </Alert>
        <Link href="/vorstand/aemter" className={buttonClasses({ variant: "secondary", className: "self-start" })}>
          {t("toMandates")}
        </Link>
      </div>
    );
  }
  // Today in Kaiserslautern: a request cannot come from the future.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());

  return (
    <>
      <Card className="max-w-3xl">
        <h2 className="text-xl">{name}</h2>
        <p className="mt-1 text-muted">{member.email}</p>
        <h3 className="mt-5 text-lg">{t("erasedTitle")}</h3>
        <p className="mt-1.5">{t("erased")}</p>
        <h3 className="mt-5 text-lg">{t("keptTitle")}</h3>
        <p className="mt-1.5">{t("kept")}</p>
        <Alert tone="warning" className="mt-5">
          {t("final")}
        </Alert>
      </Card>
      <Card className="max-w-3xl">
        <EraseForm id={member.id} name={name} today={today} locale={locale} />
      </Card>
    </>
  );
}

// Erasure of a member on request (card #124, GDPR Art. 17).
export default async function EraseMemberPage({ params }: { params: Params }) {
  const t = await getTranslations("MemberErasure");
  return (
    <BoardPage back="/vorstand/mitglieder" backLabel={t("backToRegister")} title={t("title")} intro={t("intro")}>
      <Erasure params={params} />
    </BoardPage>
  );
}
