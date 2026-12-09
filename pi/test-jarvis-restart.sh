#!/usr/bin/env bash
# Self-check for jarvis-restart.sh. Uses a fake docker so nothing really restarts.
set -u
here=$(cd "$(dirname "$0")" && pwd)
fake=$(mktemp -d); trap 'rm -rf "$fake"' EXIT
printf '#!/bin/sh\necho "docker $*" >> %s/calls\n' "$fake" > "$fake/docker"; chmod +x "$fake/docker"
touch "$fake/calls"
run() { SSH_ORIGINAL_COMMAND="$1" DOCKER="$fake/docker" bash "$here/jarvis-restart.sh"; }
fail=0
check() { if [ "$1" = "$2" ]; then echo "ok   $3"; else echo "FAIL $3 (got '$1', want '$2')"; fail=1; fi; }

run grocy >/dev/null; check "$?" 0 "allowed app exits 0"
check "$(cat "$fake/calls")" "docker restart grocy" "allowed app is restarted"
: > "$fake/calls"
run homeassistant >/dev/null 2>&1; check "$?" 2 "homeassistant refused"
run "grocy; reboot" >/dev/null 2>&1; check "$?" 2 "injection refused"
run "" >/dev/null 2>&1; check "$?" 2 "empty refused"
run "uptime-kuma" >/dev/null; check "$?" 0 "hyphen name allowed"
check "$(cat "$fake/calls")" "docker restart uptime-kuma" "only the allowed restart ran"
exit $fail
