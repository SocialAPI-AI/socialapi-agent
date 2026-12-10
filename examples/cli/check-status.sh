#!/usr/bin/env bash
# Show a post's status and, for each target, its status and any error.
# Usage: check-status.sh <post_id>
set -euo pipefail
command -v socialapi >/dev/null || { echo "Install the CLI first: npm install -g socialapi-cli" >&2; exit 2; }
post_id="${1:?Usage: check-status.sh <post_id>}"

socialapi get-post "$post_id" | node -e '
let d = ""
process.stdin.on("data", (c) => (d += c)).on("end", () => {
  const p = JSON.parse(d)
  console.log(`${p.id}: ${p.status}${p.scheduled_at ? " (scheduled for " + p.scheduled_at + ")" : ""}`)
  for (const t of p.targets ?? []) {
    console.log(`  ${t.platform ?? ""} ${t.account_id}: ${t.status}${t.error ? " - " + JSON.stringify(t.error) : ""}`)
  }
})'
