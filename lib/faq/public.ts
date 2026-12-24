import "server-only";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { cacheLife, cacheTag } from "next/cache";
import { env } from "@/lib/env";
import type { FaqTopic } from "@/services/faq/faqForm";

// Published questions for the FAQ page (card #126), without a session: Row
// Level Security only gives the published ones.

// Cleared when the board changes a question.
export const FAQ_TAG = "faq";

type Text = { de: string; fr: string; en: string };
export type FaqEntry = { id: string; question: Text; answer: Text };
export type FaqSection = { topic: FaqTopic; entries: FaqEntry[] };

// Topics in their order, each with its questions; topics without a question
// are left out. Empty when the database does not answer (also during the build).
export async function getFaq(): Promise<FaqSection[]> {
  "use cache";
  cacheTag(FAQ_TAG);
  cacheLife("minutes");

  const supabase = createAnonClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase
    .from("faq_entries")
    .select("id, question_de, question_fr, question_en, answer_de, answer_fr, answer_en, position, faq_topics!inner(code, position)")
    .eq("published", true);
  if (error || !data) {
    console.error("faq not available", error?.message);
    return [];
  }

  const rows = data.map((row) => {
    const topic = (Array.isArray(row.faq_topics) ? row.faq_topics[0] : row.faq_topics) as { code: FaqTopic; position: number };
    return {
      topic,
      position: row.position,
      entry: {
        id: row.id,
        // Only German is required: it stands in for a missing translation.
        question: { de: row.question_de, fr: row.question_fr ?? row.question_de, en: row.question_en ?? row.question_de },
        answer: { de: row.answer_de, fr: row.answer_fr ?? row.answer_de, en: row.answer_en ?? row.answer_de },
      },
    };
  });
  rows.sort((a, b) => a.topic.position - b.topic.position || a.position - b.position || a.entry.question.de.localeCompare(b.entry.question.de));

  const sections: FaqSection[] = [];
  for (const row of rows) {
    const last = sections.at(-1);
    if (last?.topic === row.topic.code) last.entries.push(row.entry);
    else sections.push({ topic: row.topic.code, entries: [row.entry] });
  }
  return sections;
}
