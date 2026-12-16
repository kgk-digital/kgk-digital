import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { Container } from "@/components/ui/Container";
import { getMembershipFees, getMembershipRules } from "@/lib/content";
import { MembershipForm } from "./MembershipForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("JoinPage");
  return { title: t("eyebrow"), description: t("lead") };
}

// "Mitglied werden" (card #76, PRD A1): the membership application in 4 steps.
// The page itself is static (fees and rules are cached); the form runs in the
// browser and sends the application with a Server Action.
export default async function JoinPage() {
  const t = await getTranslations("JoinPage");
  const [fees, rules] = await Promise.all([
    getMembershipFees(),
    getMembershipRules(),
  ]);

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Container className="py-8">
        <div className="mx-auto max-w-[820px]">
          <MembershipForm fees={fees} rules={rules} />
        </div>
      </Container>
    </>
  );
}
