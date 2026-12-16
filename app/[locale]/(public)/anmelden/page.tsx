import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { SignInForm } from "./SignInForm";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SignIn");
  // A sign-in page has nothing to show in search results.
  return { title: t("title"), robots: { index: false } };
}

// The confirm route sends the visitor back here with ?error=link when the
// link has expired or was already used.
async function Form({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <SignInForm linkError={error === "link"} />;
}

// Sign-in page (card #66, PRD M1): the member types their e-mail address and
// gets a link. No password to remember or to leak.
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const t = await getTranslations("SignIn");

  return (
    <Container className="py-12">
      <Card className="mx-auto max-w-md">
        <h1 className="text-[clamp(26px,3.4vw,34px)]">{t("title")}</h1>
        <p className="mt-2 mb-6 text-muted">{t("intro")}</p>
        {/* searchParams are only known per request: the rest of the page stays static. */}
        <Suspense>
          <Form searchParams={searchParams} />
        </Suspense>
      </Card>
    </Container>
  );
}
