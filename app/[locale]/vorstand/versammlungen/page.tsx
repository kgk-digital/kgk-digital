import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { Badge, type Tone } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Table } from "@/components/ui/Table";
import { Link } from "@/i18n/navigation";
import { listAssemblies, type AssemblyStatus } from "@/lib/assemblies/board";
import { BoardPage } from "../BoardPage";
import { requireAssemblyManager } from "./access";

const tones: Record<AssemblyStatus, Tone> = { scheduled: "blue", in_progress: "yellow", closed: "green", cancelled: "grey" };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardAssemblies");
  return { title: t("title"), robots: { index: false } };
}

async function Assemblies({ locale }: { locale: string }) {
  await requireAssemblyManager(locale);
  const t = await getTranslations("BoardAssemblies");
  const format = await getFormatter();
  const assemblies = await listAssemblies();

  return (
    <>
      <Link href="/vorstand/versammlungen/neu" className={buttonClasses({ className: "self-start" })}>{t("new")}</Link>
      {assemblies.length === 0 ? (
        <p className="text-muted">{t("none")}</p>
      ) : (
        <Table>
          <thead>
            <tr>
              <th scope="col">{t("columns.assembly")}</th>
              <th scope="col">{t("columns.date")}</th>
              <th scope="col">{t("columns.invitation")}</th>
              <th scope="col">{t("columns.status")}</th>
            </tr>
          </thead>
          <tbody>
            {assemblies.map((assembly) => (
              <tr key={assembly.id}>
                <td>
                  <Link href={`/vorstand/versammlungen/${assembly.id}`} className="font-semibold text-brand-600 hover:underline">
                    {assembly.title}
                  </Link>
                </td>
                <td className="whitespace-nowrap">
                  {format.dateTime(new Date(assembly.heldAt), { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" })}
                </td>
                <td>
                  {assembly.invitationSentAt
                    ? format.dateTime(new Date(assembly.invitationSentAt), { dateStyle: "medium", timeZone: "Europe/Berlin" })
                    : t("columns.notSent")}
                </td>
                <td><Badge tone={tones[assembly.status]}>{t(`statuses.${assembly.status}`)}</Badge></td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}

// Assemblies (card #91, PRD B6), for the chair and the secretary general.
export default async function AssembliesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("BoardAssemblies");
  return (
    <BoardPage back="/vorstand" backLabel={t("back")} title={t("title")} intro={t("intro")}>
      <Assemblies locale={locale} />
    </BoardPage>
  );
}
