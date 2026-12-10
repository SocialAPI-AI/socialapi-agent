#!/usr/bin/env bash
# List connected accounts with the id to put in a post's targets[].account_id.
# Usage: list-accounts.sh [brand_id]
set -euo pipefail
command -v socialapi >/dev/null || { echo "Install the CLI first: npm install -g socialapi-cli" >&2; exit 2; }

if [ -n "${1:-}" ]; then
  socialapi list-accounts --brand-id "$1" --pretty
else
  socialapi list-accounts --pretty
fi
