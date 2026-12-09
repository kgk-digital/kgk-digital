import type { Locale } from "next-intl";

// A text written in the 3 languages of the site (specs § 9: content is
// translated by the board, not by the code).
export type Localized = Record<Locale, string>;

// Activity categories (prototype: sport, culture, jeunesse, pro, entraide, assemblee).
export type ActivityCategory = "sport" | "culture" | "youth" | "career" | "support" | "assembly";

export type Activity = {
  id: string;
  category: ActivityCategory;
  title: Localized;
  // Date and time with the offset of Kaiserslautern, e.g. 2026-12-12T15:00:00+01:00.
  startsAt: string;
  place: Localized;
  // Members-only activities (assemblies) never appear on the public pages.
  isPublic: boolean;
};

export type NewsItem = {
  slug: string;
  // Day of publication, YYYY-MM-DD.
  publishedOn: string;
  title: Localized;
  excerpt: Localized;
};

// Annual fees in euros (settings fee.student / fee.worker, card #61).
export type MembershipFees = {
  student: number;
  worker: number;
};
