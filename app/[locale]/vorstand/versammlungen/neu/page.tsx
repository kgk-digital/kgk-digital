import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { getAssembly } from "@/lib/assemblies/board";
import { BoardPage } from "../../BoardPage";
import { requireAssemblyManager } from "../access";
import { AssemblyForm } from "../AssemblyForm";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BoardAssemblies");
  return { title: t("new"), robots: { index: false } };
}

// ?zweite=<id>: second assembly after one without a quorum. Same agenda
// (statute § 6.1 g), only the day is open.
async function NewAssembly({ params, searchParams }: Props) {
  const { locale } = await params;
  await requireAssemblyManager(locale);
  const t = await getTranslations("BoardAssemblies");
  const id = z.uuid().safeParse((await searchParams).zweite);
  const first = id.success ? await getAssembly(id.data) : null;
  const repeats = first && first.status === "closed" && !first.repeatedById && !first.repeatsId ? first : null;

  return (
    <>
      {repeats && <Alert tone="info">{t("secondInfo")}</Alert>}
      <Card className="max-w-3xl">
        <AssemblyForm
          repeatsId={repeats?.id}
          assembly={repeats ? { ...repeats.values, held_at: "" } : undefined}
        />
      </Card>
    </>
  );
}

export default async function NewAssemblyPage(props: Props) {
  const t = await getTranslations("BoardAssemblies");
  return (
    <BoardPage back="/vorstand/versammlungen" backLabel={t("title")} title={t("new")}>
      <NewAssembly {...props} />
    </BoardPage>
  );
}
