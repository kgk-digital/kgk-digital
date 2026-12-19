#!/usr/bin/env bash
# CI: tries the database check and the alert e-mail against a small local
# server that plays Supabase and Resend (card #94). Nothing leaves the machine.
source "$(dirname "$0")/lib.sh"
here=$(dirname "$0")
work=$(mktemp -d)

node -e '
  const http = require("http"), fs = require("fs");
  http.createServer((request, response) => {
    let body = "";
    request.on("data", (part) => (body += part));
    request.on("end", () => {
      if (request.url.startsWith("/ok/")) return response.end(`[{"code":"student"}]`);
      if (request.url.startsWith("/empty/")) return response.end("[]");
      if (request.url === "/emails") {
        fs.writeFileSync(process.argv[1], JSON.stringify({ key: request.headers.authorization, ...JSON.parse(body) }));
        return response.end("{}");
      }
      response.statusCode = 503;
      response.end();
    });
  }).listen(4599, "127.0.0.1");
' "$work/mail.json" &
server=$!
trap 'kill $server; rm -rf "$work"' EXIT
sleep 1

export RETRIES=1 RETRY_DELAY=1 SUPABASE_PUBLISHABLE_KEY=test
SUPABASE_URL=http://127.0.0.1:4599/ok bash "$here/check-db.sh"
for state in empty down; do
  if SUPABASE_URL=http://127.0.0.1:4599/$state bash "$here/check-db.sh" 2>/dev/null; then fail "check-db accepts: $state"; fi
done

TASK=backup bash "$here/alert.sh" | grep -q "No alert e-mail sent" || fail "missing settings are not reported"
TASK=backup RESEND_API_KEY=key EMAIL_FROM=from@example.de ALERT_EMAIL=to@example.de RUN_URL=https://example.de/run \
  RESEND_URL=http://127.0.0.1:4599/emails bash "$here/alert.sh"
node -e '
  const mail = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const ok = mail.key === "Bearer key" && mail.to[0] === "to@example.de" && mail.from === "from@example.de" &&
    mail.subject.includes("wöchentliche") && mail.text.includes("https://example.de/run");
  if (!ok) { console.error(mail); process.exit(1); }
' "$work/mail.json"
echo "Database check and alert e-mail work"
