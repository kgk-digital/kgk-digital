import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/PageHeader";
import { Alert } from "@/components/ui/Alert";
import { Container } from "@/components/ui/Container";

// Frame of the legal pages (card #93). The texts are in German only: German
// law requires them, and the German version is the binding one. Visitors in
// French or English get a short note in their language.
export async function LegalPage({
  eyebrow,
  title,
  draft,
  children,
}: {
  eyebrow: string;
  title: string;
  // True while the board has not given every detail: shows the draft notice.
  draft: boolean;
  children: ReactNode;
}) {
  const locale = await getLocale();
  const t = await getTranslations("LegalPages");

  return (
    <>
      <PageHeader eyebrow={eyebrow} title={title} />
      <Container className="pt-8 pb-[72px]">
        {/* Narrow column: long legal text is hard to read on wide lines. */}
        <div lang="de" className="max-w-[820px] space-y-4">
          {locale !== "de" && (
            <Alert tone="info" lang={locale}>
              {t("germanOnly")}
            </Alert>
          )}
          {draft && (
            <Alert tone="warning">
              <strong>Entwurf:</strong> Einige Angaben fehlen noch (gelb markiert). Der Vorstand ergänzt und
              prüft diesen Text vor der Veröffentlichung der Website.
            </Alert>
          )}
          <div className="space-y-8 [&_a]:font-semibold [&_a]:text-brand-600 [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mb-2 [&_h2]:text-[clamp(20px,2.4vw,24px)] [&_h3]:mt-4 [&_h3]:mb-1 [&_h3]:text-[17px] [&_li]:ml-5 [&_li]:list-disc [&_p+p]:mt-2 [&_ul]:mt-2 [&_ul]:space-y-1">
            {children}
          </div>
        </div>
      </Container>
    </>
  );
}

// A detail the board still has to give. Yellow and in brackets, so it cannot
// go live unnoticed; screen readers read the same text.
export function Missing({ what }: { what: string }) {
  return (
    <mark className="rounded bg-accent-gold/40 px-1 font-semibold text-ink">[noch einzutragen: {what}]</mark>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
