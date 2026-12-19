#!/usr/bin/env bash
# Tells the board by e-mail that a task failed (card #94), through Resend.
# Usage: TASK=health|backup|restore-test RUN_URL=... bash scripts/backup/alert.sh
# Plain German text: the board area is in German, and no personal data goes in.
source "$(dirname "$0")/lib.sh"

case "${TASK:-}" in
  health) subject="Die Datenbank der KGK-Website antwortet nicht" ;;
  backup) subject="Die wöchentliche Datensicherung ist fehlgeschlagen" ;;
  restore-test) subject="Der Test der Datensicherung ist fehlgeschlagen" ;;
  *) fail "unknown task: ${TASK:-}" ;;
esac

if [ -z "${RESEND_API_KEY:-}" ] || [ -z "${EMAIL_FROM:-}" ] || [ -z "${ALERT_EMAIL:-}" ]; then
  echo "::warning::No alert e-mail sent: RESEND_API_KEY, EMAIL_FROM or ALERT_EMAIL is missing"
  exit 0
fi

jq --null-input --arg from "$EMAIL_FROM" --arg to "$ALERT_EMAIL" --arg subject "$subject" --arg url "${RUN_URL:-}" '{
  from: $from, to: [$to], subject: $subject,
  text: ($subject + ".\n\nBitte informiert die Person, die die Website betreut.\nProtokoll: " + $url + "\nAnleitung: docs/backup.md im Repository kgk-digital.\n")
}' | curl --silent --show-error --fail --max-time 20 --retry 3 --output /dev/null \
  --header "Authorization: Bearer $RESEND_API_KEY" --header "Content-Type: application/json" \
  --data @- "${RESEND_URL:-https://api.resend.com/emails}" || fail "the alert e-mail was not sent"
echo "Alert e-mail sent"
