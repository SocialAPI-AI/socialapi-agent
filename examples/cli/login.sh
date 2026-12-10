#!/usr/bin/env bash
# Sign the socialapi CLI in, then show who is signed in.
# With SOCIALAPI_API_KEY set, the CLI uses it and no login is needed.
set -euo pipefail
command -v socialapi >/dev/null || { echo "Install the CLI first: npm install -g socialapi-cli" >&2; exit 2; }

if [ -z "${SOCIALAPI_API_KEY:-}" ]; then
  socialapi login            # opens the browser; add --no-browser on a remote machine
fi
socialapi whoami --pretty
