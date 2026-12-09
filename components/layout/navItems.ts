// Public pages shown in the main navigation (card #68, PRD V2), in the prototype order.
// `key` points to the translated label in messages/*.json under "Nav".
// Same German slugs in every language (/de/satzung, /fr/satzung, /en/satzung):
// pages that do not exist yet show the translated 404 page.
export const navItems = [
  { href: "/", key: "home" },
  { href: "/verein", key: "about" },
  { href: "/aktivitaeten", key: "activities" },
  { href: "/neuigkeiten", key: "news" },
  { href: "/ankommen", key: "newcomers" },
  { href: "/satzung", key: "statutes" },
  { href: "/kontakt", key: "contact" },
] as const;

export const joinHref = "/mitglied-werden";

// Legal pages linked from every page footer (German law: Impressum and
// Datenschutzerklärung must be reachable from each page). Keys under "Footer".
export const legalItems = [
  { href: "/impressum", key: "imprint" },
  { href: "/datenschutz", key: "privacy" },
] as const;

// "/" is only active on the home page; "/satzung" is also active on "/satzung/3".
export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
