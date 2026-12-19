import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { PublicMessageForm } from "@/components/messages/PublicMessageForm";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ContactPage");
  return { title: t("eyebrow"), description: t("lead") };
}

// Contact page (card #75, PRD V2): one form, the message goes to the board.
export default async function ContactPage() {
  const t = await getTranslations("ContactPage");

  return (
    <>
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <Container className="max-w-[780px] pt-8 pb-[72px]">
        <Card>
          <PublicMessageForm kind="contact" />
        </Card>
      </Container>
    </>
  );
}
