import { useTranslations } from "next-intl";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CloudflareAnalytics } from "@/components/layout/CloudflareAnalytics";

// Layout of the public pages (card #68, specs § 4: route group "(public)").
// The parentheses keep "(public)" out of the URL: /de stays /de.
// The member area (mitglied/) and the board area (vorstand/) will get their own layouts.
export default function PublicLayout({ children }: { children: React.ReactNode }) {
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
      <CloudflareAnalytics />
    </>
  );
}
