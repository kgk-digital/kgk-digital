import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { FaqInput, FaqTopic, FaqValues } from "@/services/faq/faqForm";

// Questions of the FAQ as the board writes them (card #126), with the board
// member's own session: the policies of the table decide (chair and secretary
// general, with the second factor). Errors keep only the Postgres code and message.

type DbError = { code: string; message: string };
function fail(what: string, error: DbError): never {
  throw new Error(`${what} failed: ${error.code} ${error.message}`);
}

const topicCode = (relation: unknown) =>
  ((Array.isArray(relation) ? relation[0] : relation) as { code: FaqTopic } | null)?.code ?? "other";

export async function canEditFaq(): Promise<boolean> {
  const { data, error } = await (await createClient()).rpc("has_board_role", { role_codes: ["president", "secretary"] });
  if (error) fail("has_board_role", error);
  return data === true;
}

export type BoardFaqEntry = {
  id: string;
  topic: FaqTopic;
  question: string;
  position: number;
  published: boolean;
  // Languages where the question or the answer is still missing.
  missing: ("fr" | "en")[];
};

// In the order of the page.
export async function listBoardFaq(): Promise<BoardFaqEntry[]> {
  const { data, error } = await (await createClient())
    .from("faq_entries")
    .select("id, question_de, question_fr, question_en, answer_fr, answer_en, position, published, faq_topics(code, position)")
    .order("position");
  if (error) fail("faq select", error);
  const topicPosition = (relation: unknown) =>
    ((Array.isArray(relation) ? relation[0] : relation) as { position: number } | null)?.position ?? 0;
  return data
    .map((row) => ({
      id: row.id,
      topic: topicCode(row.faq_topics),
      topicPosition: topicPosition(row.faq_topics),
      question: row.question_de,
      position: row.position,
      published: row.published,
      missing: (["fr", "en"] as const).filter((language) => !row[`question_${language}`] || !row[`answer_${language}`]),
    }))
    .sort((a, b) => a.topicPosition - b.topicPosition || a.position - b.position)
    .map((entry) => ({
      id: entry.id,
      topic: entry.topic,
      question: entry.question,
      position: entry.position,
      published: entry.published,
      missing: entry.missing,
    }));
}

// The form values of one question, or null when it does not exist.
export async function getFaqValues(id: string): Promise<FaqValues | null> {
  const { data, error } = await (await createClient())
    .from("faq_entries")
    .select("question_de, question_fr, question_en, answer_de, answer_fr, answer_en, position, published, faq_topics(code)")
    .eq("id", id)
    .maybeSingle();
  if (error) fail("faq select", error);
  if (!data) return null;
  return {
    topic: topicCode(data.faq_topics),
    position: String(data.position),
    question_de: data.question_de,
    question_fr: data.question_fr ?? "",
    question_en: data.question_en ?? "",
    answer_de: data.answer_de,
    answer_fr: data.answer_fr ?? "",
    answer_en: data.answer_en ?? "",
    published: data.published,
  };
}

// Creates (id null) or changes a question. False when the database refused
// (no right) or the question does not exist any more.
export async function saveFaq(id: string | null, entry: FaqInput): Promise<boolean> {
  const supabase = await createClient();
  const { data: topic, error: topicError } = await supabase.from("faq_topics").select("id").eq("code", entry.topic).single();
  if (topicError) fail("faq topic lookup", topicError);

  const row = {
    topic_id: topic.id,
    position: entry.position,
    question_de: entry.question_de,
    question_fr: entry.question_fr,
    question_en: entry.question_en,
    answer_de: entry.answer_de,
    answer_fr: entry.answer_fr,
    answer_en: entry.answer_en,
    published: entry.published,
  };
  const query = id
    ? supabase.from("faq_entries").update(row).eq("id", id).select("id")
    : supabase.from("faq_entries").insert(row).select("id");
  const { data, error } = await query;
  // 42501: Row Level Security refused the insert.
  if (error?.code === "42501") return false;
  if (error) fail("faq save", error);
  return data.length === 1;
}

export async function deleteFaq(id: string): Promise<boolean> {
  const { data, error } = await (await createClient()).from("faq_entries").delete().eq("id", id).select("id");
  if (error) fail("faq delete", error);
  return data.length === 1;
}
