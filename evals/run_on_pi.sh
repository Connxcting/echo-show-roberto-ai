#!/bin/sh
# Run the Jarvis eval on the Pi against Hermes. Loads the API key from ~/.hermes/.env; never prints it.
# Extra options pass through, e.g. ./run_on_pi.sh --limit 5
set -e
cd "$(dirname "$0")"
key="$(grep '^API_SERVER_KEY=' "$HOME/.hermes/.env" | head -1 | cut -d= -f2- | tr -d "\"' \r")"
[ -n "$key" ] || { echo "API_SERVER_KEY not found in ~/.hermes/.env" >&2; exit 1; }
# prompt.txt = the system prompt Home Assistant sends (kept out of git); without it Hermes answers with no persona
if [ -f prompt.txt ]; then set -- --system-prompt prompt.txt "$@"; fi
HERMES_API_KEY="$key" exec python3 run_eval.py --timeout 90 "$@"
