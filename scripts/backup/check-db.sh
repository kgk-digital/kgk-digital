#!/usr/bin/env bash
# Asks the database for one public row through the Supabase API (card #94):
# fails when it does not answer. The daily request also counts as activity, so
# a free Supabase project is not paused after a week.
# Usage: SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... bash scripts/backup/check-db.sh
source "$(dirname "$0")/lib.sh"
: "${SUPABASE_URL:?SUPABASE_URL is missing}" "${SUPABASE_PUBLISHABLE_KEY:?SUPABASE_PUBLISHABLE_KEY is missing}"

answer=$(curl --silent --show-error --fail --max-time 20 \
  --retry "${RETRIES:-4}" --retry-delay "${RETRY_DELAY:-30}" --retry-all-errors \
  --header "apikey: $SUPABASE_PUBLISHABLE_KEY" \
  "$SUPABASE_URL/rest/v1/fee_categories?select=code&limit=1") || fail "the database does not answer"
[[ $answer == '[{"code":'* ]] || fail "the database answers, but without the expected data"
echo "The database answers"
