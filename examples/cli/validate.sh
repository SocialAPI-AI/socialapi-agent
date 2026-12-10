#!/usr/bin/env bash
# Check a post body against each target platform's rules. Publishes nothing and costs nothing.
# Usage: validate.sh examples/posts/instagram-reel.json
set -euo pipefail
command -v socialapi >/dev/null || { echo "Install the CLI first: npm install -g socialapi-cli" >&2; exit 2; }
file="${1:?Usage: validate.sh <post.json>}"

# validate-post takes the content fields of a create-post body; title, first_comment
# and visibility exist there only per target, so they are copied onto each target.
node -e '
const b = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))
const shared = Object.fromEntries(["title", "first_comment", "visibility"].filter((k) => k in b).map((k) => [k, b[k]]))
b.targets = (b.targets ?? []).map((t) => ({ ...shared, ...t }))
const keep = ["text", "media", "media_ids", "platform_data", "scheduled_at", "segments", "targets"]
process.stdout.write(JSON.stringify(Object.fromEntries(keep.filter((k) => k in b).map((k) => [k, b[k]]))))
' "$file" | socialapi validate-post --data - --pretty
