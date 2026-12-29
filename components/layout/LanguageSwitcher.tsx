"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

// DE / FR / EN switcher (card #68, specs § 9).
// Each language is a real link to the same page in that language:
// it works without JavaScript and search engines can follow it.
// When clicked, next-intl updates the NEXT_LOCALE cookie (kept 1 year, see i18n/routing.ts).
export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const t = useTranslations("LanguageSwitcher");
  const currentLocale = useLocale();
  // Current page without the locale prefix: "/de/satzung" -> "/satzung".
  const pathname = usePathname();

  return (
    <nav
      aria-label={t("label")}
      className={`flex rounded-field border border-line bg-brand-50 p-0.5 ${className}`}
    >
      {routing.locales.map((locale) => {
        const isCurrent = locale === currentLocale;
        return (
          <Link
            key={locale}
            href={pathname}
            locale={locale}
            // Not needed in advance: only one language is visited at a time.
            prefetch={false}
            // Screen readers say "FR, Français" with the right accent. No
            // aria-label: the visible "FR" must stay part of the accessible
            // name, for people who use voice control (WCAG 2.5.3).
            lang={locale}
            aria-current={isCurrent ? "true" : undefined}
            className={`rounded-[7px] px-2 py-1 text-xs font-semibold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 ${
              isCurrent
                ? "bg-white text-brand-900 shadow-sm"
                : "text-muted hover:text-brand-900"
            }`}
          >
            {locale.toUpperCase()}
            <span className="sr-only">, {languageName(locale)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

// Name of a language in that language ("de" -> "Deutsch", "fr" -> "Français"),
// given by the browser / Node.js (Intl), so there is no hard-coded text.
function languageName(locale: string) {
  const name = new Intl.DisplayNames([locale], { type: "language" }).of(locale) ?? locale;
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}
