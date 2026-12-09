import { useTranslations } from "next-intl";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Container } from "@/components/ui/Container";
import { Link } from "@/i18n/navigation";

// Shown for unknown pages. It is outside the (public) layout, so it adds the
// header itself: the visitor can keep navigating from here.
export default function NotFoundPage() {
  const t = useTranslations("NotFoundPage");

  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Container className="py-8">
          <h1 className="text-3xl font-bold">{t("title")}</h1>
          <p className="mt-2">{t("description")}</p>
          <Link href="/" className="mt-4 inline-block underline">
            {t("backHome")}
          </Link>
        </Container>
      </main>
      <SiteFooter />
    </>
  );
}
