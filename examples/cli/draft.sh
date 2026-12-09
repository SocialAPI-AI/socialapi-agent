#!/usr/bin/env bash
# Save a post as a draft: nothing goes public. Prints the draft's post id.
# Usage: draft.sh examples/posts/linkedin-page.json
set -euo pipefail
command -v socialapi >/dev/null || { echo "Install the CLI first: npm install -g socialapi-cli" >&2; exit 2; }
file="${1:?Usage: draft.sh <post.json>}"

if grep -Eq '"(publish_now|scheduled_at|queue_id)"' "$file"; then
  echo "$file publishes or schedules the post. Use schedule.sh for that, or remove publish_now, scheduled_at and queue_id." >&2
  exit 2
fi
socialapi create-post --data @"$file" | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const p=JSON.parse(d);console.log(p.id, p.status)})'
