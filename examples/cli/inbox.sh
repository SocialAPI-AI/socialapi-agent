#!/usr/bin/env bash
# Read the inbox: the latest DM conversations, then the posts with comments. Sends nothing.
# Usage: inbox.sh [account_id]
set -euo pipefail
command -v socialapi >/dev/null || { echo "Install the CLI first: npm install -g socialapi-cli" >&2; exit 2; }
account=()
[ -n "${1:-}" ] && account=(--account-id "$1")

echo "== Conversations"
socialapi list-conversations ${account[@]+"${account[@]}"} --limit 20 --pretty
echo "== Posts with comments"
socialapi list-commented-posts ${account[@]+"${account[@]}"} --limit 10 --pretty
# Read one post's comments with: socialapi list-comments <post_id> --pretty
# Read one conversation with:     socialapi list-messages <conversation_id> --pretty
