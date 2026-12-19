#!/usr/bin/env bash
# Starts an empty local Supabase database (no migration, no seed) on port 54322,
# to try a restore (card #94). For CI runners: it needs the port to be free.
source "$(dirname "$0")/lib.sh"

work=$(mktemp -d)
mkdir "$work/supabase"
sed 's/"project_id": "[^"]*"/"project_id": "kgk-restore-test"/' supabase/config.jsonc >"$work/supabase/config.jsonc"
cp -r supabase/templates "$work/supabase/"
npx supabase db start --workdir "$work"
