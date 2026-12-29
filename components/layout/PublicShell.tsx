import { useTranslations } from "next-intl";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

// Header, main and footer of the public pages (card #68). Shared by the
// public layout and the check page of the member card, which must not load
// the analytics (card #127).
export function PublicShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Nav");

  return (
    <>
      {/* First focusable element: keyboard users can jump over the navigation. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-field focus:bg-white focus:px-4 focus:py-2 focus:shadow-raised"
      >
        {t("skipToContent")}
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
