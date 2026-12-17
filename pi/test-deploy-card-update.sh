#!/usr/bin/env bash
# Self-check for deploy-card-update.sh. Fake docker + curl on PATH, fake HOME: nothing real is touched.
# Rules: HA is always started again if a step fails while it is stopped; nothing changes if inputs are wrong;
# a changed jarvis-home.js with an un-bumped import version stops (Chrome would keep the old cached module).
set -u
here=$(cd "$(dirname "$0")" && pwd)
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
fail=0
check() { if [ "$1" = "$2" ]; then echo "ok   $3"; else echo "FAIL $3 (got '$1', want '$2')"; fail=1; fi; }

# $1 storage step exit, $2 resource-found exit, $3 live card already imports this version (0 = yes),
# $4 home module content identical to live (0 = yes)
setup() {
  rm -rf "${t:?}/bin" "$t/home" "$t/dep" "$t/card" "$t/calls"; mkdir -p "$t/bin" "$t/home" "$t/dep" "$t/card"
  printf 'import { ICONS } from "./jarvis-home.js?v=2";\n' > "$t/card/jarvis-eyes-card.js"
  echo "export const ICONS = 1;" > "$t/card/jarvis-home.js"
  cp "$here/deploy-card-update.sh" "$t/dep/"
  cat > "$t/bin/docker" <<EOF
#!/bin/sh
echo "docker \$*" >> "$t/calls"
cat > /dev/null 2>&1   # swallow piped input like the real one
case "\$*" in
  *"grep -q jarvis-home.js"*) exit $3 ;;
  *"cmp -s"*) exit $4 ;;
  *"grep -q"*) exit $2 ;;
  "run "*"python3"*) exit $1 ;;
esac
exit 0
EOF
  printf '#!/bin/sh\nexit %s\n' "${CURL_RC:-0}" > "$t/bin/curl"; printf '#!/bin/sh\nexit 0\n' > "$t/bin/sleep"
  chmod +x "$t/bin/docker" "$t/bin/curl" "$t/bin/sleep"
  touch "$t/calls"
}
run() { HOME="$t/home" PATH="$t/bin:$PATH" bash "$t/dep/deploy-card-update.sh" > "$t/out" 2>&1 < /dev/null; }
writes() { grep -c 'cat > /config/www/\|docker stop' "$t/calls"; }

setup 0 0 1 1; run; rc=$?
check "$rc" 0 "happy path (new home module version) exits 0"
check "$(grep -c '^docker start homeassistant' "$t/calls")" 1 "happy path starts HA once"
check "$(grep -c 'cat > /config/www/' "$t/calls")" 2 "card and home module copied"
check "$(grep -c 'entrypoint sh' "$t/calls")" 0 "happy path restores nothing"

setup 1 0 1 1; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "storage failure exits non-zero"
check "$(grep -c '^docker start homeassistant' "$t/calls")" 1 "storage failure still starts HA"
check "$(grep -c 'entrypoint sh' "$t/calls")" 1 "storage failure restores the backups"

setup 0 1 1 1; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "no card resource on the dashboard stops"
check "$(writes)" 0 "no resource: nothing written, HA untouched"

setup 0 0 0 1; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "changed home module without a version bump stops"
check "$(writes)" 0 "un-bumped version: nothing written, HA untouched"

setup 0 0 0 0; run; rc=$?
check "$rc" 0 "card-only change (same home module, same version) goes ahead"

setup 0 0 1 1; printf 'const x = 1;\n' > "$t/card/jarvis-eyes-card.js"; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "card without a jarvis-home.js?v=N import stops"
check "$(grep -c 'docker' "$t/calls")" 0 "bad card stops before any docker call"
CURL_RC=7 setup 0 0 1 1; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "HA not answering after the update exits non-zero"
check "$(grep -c 'Update applied' "$t/out")" 1 "HA not answering: says the update is applied and how to undo it"
exit $fail
