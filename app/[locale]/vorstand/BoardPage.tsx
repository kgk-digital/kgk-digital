import { Suspense, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";

// Frame of a tool of the board: back link, title and the content, which is
// only known per request and so renders inside <Suspense>.
export function BoardPage({ back, backLabel, title, intro, children }: {
  back: string;
  backLabel: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  const t = useTranslations("BoardArea");
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="flex flex-col gap-8 py-12">
          <div>
            <Link href={back} className="text-[14px] text-brand-600 hover:underline">
              ← {backLabel}
            </Link>
            <h1 className="mt-2 text-[clamp(26px,3.4vw,34px)]">{title}</h1>
            {intro && <p className="mt-2 text-muted">{intro}</p>}
          </div>
          <Suspense fallback={<p className="text-muted">{t("loading")}</p>}>{children}</Suspense>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
