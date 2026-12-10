#!/usr/bin/env bash
# Schedule a post for a time (RFC 3339, UTC), after you confirm. Costs 1 post credit.
# Usage: schedule.sh examples/posts/scheduled-multi-platform.json [2027-03-01T09:00:00Z]
# Without a time, the body's own scheduled_at is used.
set -euo pipefail
command -v socialapi >/dev/null || { echo "Install the CLI first: npm install -g socialapi-cli" >&2; exit 2; }
file="${1:?Usage: schedule.sh <post.json> [scheduled_at]}"
at="${2:-}"

# Scheduling makes the post go public later: show what, where and when, then ask.
node -e '
const b = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))
const at = process.argv[2] || b.scheduled_at
if (!at) { console.error("No time: pass one or set scheduled_at in the body."); process.exit(2) }
console.log("Text:    " + b.text)
for (const t of b.targets) console.log("Target:  " + t.account_id + (t.scheduled_at ? " at " + t.scheduled_at : "") + (t.text ? " (own text: " + t.text + ")" : ""))
for (const seg of b.segments ?? []) console.log("Then:    " + seg.text)
console.log("When:    " + at + " (a target with its own time keeps it)")
' "$file" "$at"
read -r -p "Schedule this post? [y/N] " answer
[ "$answer" = "y" ] || { echo "Not scheduled."; exit 1; }

if [ -n "$at" ]; then
  socialapi create-post --data @"$file" --scheduled-at "$at" --pretty
else
  socialapi create-post --data @"$file" --pretty
fi
