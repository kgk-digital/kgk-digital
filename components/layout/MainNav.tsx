"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/Button";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { isActive, joinHref, navItems, navLinkClasses } from "./navItems";

// Main navigation (card #68).
// - Wide screens (>= 1280px: the French labels need it, with the two links of a board member): links in a row + language switcher.
// - Smaller screens: a "burger" button opens the same links as a list under the header.
// `account`: the links that depend on the session, rendered on the server (card #121).
export function MainNav({ account }: { account: ReactNode }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the mobile menu after navigating to another page.
  // (Adjusting state during render when a value changes: recommended React pattern,
  // no extra render like with useEffect.)
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setOpen(false);
  }

  // Escape closes the mobile menu (keyboard users).
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="ml-auto flex-none cursor-pointer rounded-field border border-line bg-white p-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 xl:hidden"
        aria-expanded={open}
        aria-controls="main-nav"
        aria-label={open ? t("closeMenu") : t("openMenu")}
        onClick={() => setOpen((value) => !value)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>

      <nav
        id="main-nav"
        aria-label={t("label")}
        className={`${open ? "flex" : "hidden"} absolute inset-x-0 top-full flex-col gap-1 border-b border-line bg-white px-4 pt-2.5 pb-4 shadow-raised xl:static xl:ml-auto xl:flex xl:flex-row xl:items-center xl:gap-0.5 xl:border-0 xl:bg-transparent xl:p-0 xl:shadow-none`}
      >
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={navLinkClasses(isActive(pathname, item.href))}
            aria-current={isActive(pathname, item.href) ? "page" : undefined}
          >
            {t(item.key)}
          </Link>
        ))}
        {account}

        <Link
          href={joinHref}
          className={buttonClasses({
            variant: "danger",
            size: "sm",
            className: "mt-1.5 whitespace-nowrap no-underline xl:mt-0 xl:ml-1.5",
          })}
          aria-current={isActive(pathname, joinHref) ? "page" : undefined}
        >
          {t("join")}
        </Link>

        <LanguageSwitcher className="mt-2 w-fit xl:mt-0 xl:ml-3" />
      </nav>
    </>
  );
}
