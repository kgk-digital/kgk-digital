import type { Locale } from "next-intl";

// A text written in the 3 languages of the site (specs § 9: content is
// translated by the board, not by the code).
export type Localized = Record<Locale, string>;

// Activity categories (prototype: sport, culture, jeunesse, pro, entraide, assemblee).
export type ActivityCategory =
  "sport" | "culture" | "youth" | "career" | "support" | "assembly";

export type Activity = {
  id: string;
  category: ActivityCategory;
  title: Localized;
  // Date and time with the offset of Kaiserslautern, e.g. 2026-12-12T15:00:00+01:00.
  startsAt: string;
  place: Localized;
  description: Localized;
  // Maximum number of participants; null = no limit (no sign-up needed).
  capacity: number | null;
  // Sign-ups so far, members and guests (table registrations, card #60).
  registrations: number;
  // Members-only activities (assemblies) never appear on the public pages.
  isPublic: boolean;
};

export type NewsItem = {
  slug: string;
  // Day of publication, YYYY-MM-DD.
  publishedOn: string;
  title: Localized;
  text: Localized;
};

// Annual fees in euros (settings fee.student / fee.worker, card #61).
export type MembershipFees = {
  student: number;
  worker: number;
};

// A board member shown on the "About us" page (table board_profiles, card #60).
export type BoardMember = {
  name: string;
  role: Localized;
};

// A project of the board's programme (prototype "Unsere Projekte 2026–2028").
export type Project = {
  name: string;
  description: Localized;
};

// One article of the statute (table statute_articles, cards #60 / #73).
export type StatuteBlock = {
  // p = paragraph, h3 / h4 = sub-headings, li = list item (consecutive items form one list).
  type: "p" | "h3" | "h4" | "li";
  text: string;
};

export type StatuteArticle = {
  // Anchor in the URL: /satzung#p3. Stable, other pages link to it.
  id: string;
  title: string; // German, e.g. "§ 3 Erwerb der Mitgliedschaft"
  summary: Localized;
  blocks: StatuteBlock[]; // official German text
};

// Legal data of the association (setting association.legal, card #61), for
// the Impressum and the privacy notice. null = not given by the board yet:
// the pages then show a visible placeholder and a "draft" notice.
export type LegalInfo = {
  name: string;
  registerCourt: string;
  registerNumber: string;
  // Postal address, one line per entry: ["Musterstraße 1", "67655 Kaiserslautern"].
  address: string[] | null;
  email: string | null;
  // Who represents the association (statute § 6: chair and secretary general, each alone).
  representatives: { name: string; role: string }[];
};
