import "server-only";
import type { MembershipRules } from "@/domain/membership/application";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { cacheLife } from "next/cache";
import { parseStatuteBody } from "@/domain/statutes/body";
import { env } from "@/lib/env";
import { berlinDate } from "@/lib/calendar";
import { getPublicFees } from "@/lib/settings";
import {
  demoActivities,
  demoBoard,
  demoFees,
  demoLegal,
  demoNews,
  demoProjects,
} from "./demo";
import type {
  Activity,
  BoardMember,
  MembershipFees,
  NewsItem,
  LegalInfo,
  Project,
  StatuteArticle,
} from "./types";

export type {
  Activity,
  ActivityCategory,
  BoardMember,
  Localized,
  MembershipFees,
  NewsItem,
  Project,
  StatuteArticle,
  StatuteBlock,
  LegalInfo,
} from "./types";

// Content of the public pages (card #70). The pages only call these functions:
// when the tables of card #60 / #61 exist, only this file changes (demo data ->
// Supabase), the pages stay the same.
//
// "use cache": the result is shared by all visitors and computed again at most
// every hour, so the pages stay fast (no database call per visit) and an
// activity disappears from "upcoming" within an hour after it started.

// Next public activities, soonest first. Members-only activities are left out.
export async function getUpcomingActivities(
  limit: number,
): Promise<Activity[]> {
  "use cache";
  cacheLife("hours");

  const now = Date.now();
  return demoActivities
    .filter(
      (activity) => activity.isPublic && Date.parse(activity.startsAt) >= now,
    )
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, limit);
}

// Public activities between two days (YYYY-MM-DD, both included, Kaiserslautern
// time), earliest first. Members-only activities are never returned (card #71).
export async function getPublicActivitiesBetween(
  from: string,
  to: string,
): Promise<Activity[]> {
  "use cache";
  cacheLife("hours");

  return demoActivities
    .filter((activity) => {
      const day = berlinDate(new Date(activity.startsAt));
      return activity.isPublic && day >= from && day <= to;
    })
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

// One public activity, or null (unknown id or members only).
export async function getPublicActivity(id: string): Promise<Activity | null> {
  "use cache";
  cacheLife("hours");

  return (
    demoActivities.find(
      (activity) => activity.id === id && activity.isPublic,
    ) ?? null
  );
}

// Ids of the public activities, to build their detail pages in advance.
export async function getPublicActivityIds(): Promise<string[]> {
  "use cache";
  cacheLife("hours");

  return demoActivities
    .filter((activity) => activity.isPublic)
    .map((activity) => activity.id);
}

// Number of public activities still to come (home page key figures).
export async function countUpcomingActivities(): Promise<number> {
  "use cache";
  cacheLife("hours");

  const now = Date.now();
  return demoActivities.filter(
    (activity) => activity.isPublic && Date.parse(activity.startsAt) >= now,
  ).length;
}

// All news, newest first.
export async function getNews(): Promise<NewsItem[]> {
  "use cache";
  cacheLife("hours");

  return [...demoNews].sort((a, b) =>
    b.publishedOn.localeCompare(a.publishedOn),
  );
}

// Latest news for the home page.
export async function getLatestNews(limit: number): Promise<NewsItem[]> {
  return (await getNews()).slice(0, limit);
}

// Fees of the settings table (card #92, cached there). If the database does not
// answer, the fees confirmed by the client: the public pages stay up.
export async function getMembershipFees(): Promise<MembershipFees> {
  return (await getPublicFees()) ?? demoFees;
}

// Age rules of the membership form. The statute (§ 3.1) allows 17 with the
// guardian's consent; the chair decided on 18.12.2026 to only accept adults.
// Card #61 moves them to the rules table (membership.min_age,
// membership.guardian_until_age).
export async function getMembershipRules(): Promise<MembershipRules> {
  "use cache";
  cacheLife("hours");

  return { minAge: 18, guardianUntilAge: 18 };
}

// Month on which the fiscal year starts (statute § 1.4: October).
// From the rules table once card #61 is merged.
export async function getFiscalYearStartMonth(): Promise<number> {
  "use cache";
  cacheLife("hours");

  return 10;
}

// Board members in the order of the statute (chair first).
export async function getBoard(): Promise<BoardMember[]> {
  "use cache";
  cacheLife("hours");

  return demoBoard;
}

export async function getProjects(): Promise<Project[]> {
  "use cache";
  cacheLife("hours");

  return demoProjects;
}

// The statute in force, article by article in its official order (cards #74
// and #73, table statute_articles). Null when the database does not answer
// (also during the build in CI): asked again after a minute.
export async function getStatutes(): Promise<StatuteArticle[] | null> {
  "use cache";

  // No session here: a cached value is shared by all visitors.
  const supabase = createAnonClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase
    .from("statute_articles")
    .select("article_number, title_de, summary_de, summary_fr, summary_en, body_de")
    .eq("is_current", true)
    .order("sort_order");
  if (error || !data?.length) {
    console.error("statute not available", error?.message ?? "no article");
    cacheLife("minutes");
    return null;
  }

  cacheLife("hours");
  return data.map((row) => ({
    // Anchors in the URL, other pages link to them: /satzung#p3, /satzung#praeambel.
    id: /^\d+$/.test(row.article_number) ? `p${row.article_number}` : "praeambel",
    title: row.title_de,
    summary: { de: row.summary_de ?? "", fr: row.summary_fr ?? "", en: row.summary_en ?? "" },
    blocks: parseStatuteBody(row.body_de),
  }));
}

// Legal data for the Impressum and the privacy notice (card #93).
export async function getLegalInfo(): Promise<LegalInfo> {
  "use cache";
  cacheLife("hours");

  return demoLegal;
}

// True while the board has not given every legal detail yet.
export function isLegalInfoComplete(info: LegalInfo): boolean {
  return info.address !== null && info.email !== null && info.representatives.length > 0;
}
