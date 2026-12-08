"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { buttonClasses } from "@/components/ui/Button";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { isActive, joinHref, navItems } from "./navItems";

// Main navigation (card #68).
// - Wide screens (>= 1120px; the prototype used 1080px, too narrow for the French labels): links in a row + language switcher.
// - Smaller screens: a "burger" button opens the same links as a list under the header.
export function MainNav() {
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

  const linkClass = (href: string) =>
    `rounded-field px-3 py-2.5 text-[14.5px] font-medium whitespace-nowrap no-underline transition-colors min-[1120px]:px-2.5 min-[1120px]:py-2 ${
      isActive(pathname, href)
        ? "bg-brand-100 text-brand-900"
        : "text-ink hover:bg-brand-50"
    }`;

  return (
    <>
      <button
        type="button"
        className="ml-auto flex-none cursor-pointer rounded-field border border-line bg-white p-2 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 min-[1120px]:hidden"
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
        className={`${open ? "flex" : "hidden"} absolute inset-x-0 top-full flex-col gap-1 border-b border-line bg-white px-4 pt-2.5 pb-4 shadow-raised min-[1120px]:static min-[1120px]:ml-auto min-[1120px]:flex min-[1120px]:flex-row min-[1120px]:items-center min-[1120px]:gap-0.5 min-[1120px]:border-0 min-[1120px]:bg-transparent min-[1120px]:p-0 min-[1120px]:shadow-none`}
      >
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={linkClass(item.href)}
            aria-current={isActive(pathname, item.href) ? "page" : undefined}
          >
            {t(item.key)}
          </Link>
        ))}

        <Link
          href={joinHref}
          className={buttonClasses({
            variant: "danger",
            size: "sm",
            className: "mt-1.5 whitespace-nowrap no-underline min-[1120px]:mt-0 min-[1120px]:ml-1.5",
          })}
          aria-current={isActive(pathname, joinHref) ? "page" : undefined}
        >
          {t("join")}
        </Link>

        <LanguageSwitcher className="mt-2 w-fit min-[1120px]:mt-0 min-[1120px]:ml-3" />
      </nav>
    </>
  );
}
