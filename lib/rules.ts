import "server-only";
import { cache } from "react";
import { rulesFromRows } from "@/domain/rules/fromRows";
import { todayInBerlin } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

// Statute rules in force today (table rules, card #61). Read once per request.
export const getRules = cache(async () => {
  const { data, error } = await (await createClient())
    .from("rules")
    .select("key, numerator, denominator, value, effective_from");
  if (error) throw new Error(`rules select failed: ${error.code} ${error.message}`);
  return rulesFromRows(data, todayInBerlin());
});
