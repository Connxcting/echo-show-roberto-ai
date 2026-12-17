#!/usr/bin/env bash
# Self-check for deploy-homescreen-v2.sh. Fake docker + curl on PATH, fake HOME: nothing real is touched.
# Rules: HA is always started again if a step fails while it is stopped; nothing changes if inputs are wrong.
set -u
here=$(cd "$(dirname "$0")" && pwd)
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
fail=0
check() { if [ "$1" = "$2" ]; then echo "ok   $3"; else echo "FAIL $3 (got '$1', want '$2')"; fail=1; fi; }

setup() {  # $1 = storage step exit, $2 = "resource is ?v=2" guard exit, $3 = "home module exists" exit (default 1)
  rm -rf "${t:?}/bin" "$t/home" "$t/dep" "$t/card" "$t/calls"; mkdir -p "$t/bin" "$t/home" "$t/dep" "$t/card/fonts"
  printf 'import { ICONS } from "./jarvis-home.js?v=1";\n' > "$t/card/jarvis-eyes-card.js"
  echo "export const ICONS = 1;" > "$t/card/jarvis-home.js"; echo "font" > "$t/card/fonts/jarvis-condensed.ttf"
  cp "$here/deploy-homescreen-v2.sh" "$t/dep/"
  cat > "$t/bin/docker" <<EOF
#!/bin/sh
echo "docker \$*" >> "$t/calls"
cat > /dev/null 2>&1   # swallow piped input like the real one
case "\$*" in
  *"grep -q"*) exit $2 ;;
  *"test -e /config/www/jarvis-home.js"*) exit ${3:-1} ;;   # 1 = not there yet
  *"test -e"*) exit 1 ;;
  "run "*"python3"*) exit $1 ;;
esac
exit 0
EOF
  printf '#!/bin/sh\nexit 0\n' > "$t/bin/curl"; chmod +x "$t/bin/docker" "$t/bin/curl"
  touch "$t/calls"
}
run() { HOME="$t/home" PATH="$t/bin:$PATH" bash "$t/dep/deploy-homescreen-v2.sh" > "$t/out" 2>&1 < /dev/null; }

setup 0 0; run; rc=$?
check "$rc" 0 "happy path (repo layout) exits 0"
check "$(grep -c '^docker start homeassistant' "$t/calls")" 1 "happy path starts HA once"
check "$(grep -c 'cat > /config/www/' "$t/calls")" 3 "card, home module and font copied"
check "$(grep -c 'entrypoint sh' "$t/calls")" 0 "happy path restores nothing"

setup 1 0; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "storage failure exits non-zero"
check "$(grep -c '^docker start homeassistant' "$t/calls")" 1 "storage failure still starts HA"
check "$(grep -c 'entrypoint sh' "$t/calls")" 1 "storage failure restores the backups"

setup 0 1; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "already deployed (not ?v=2) stops"
check "$(grep -c 'cat > /config/www/\|docker stop' "$t/calls")" 0 "already deployed: nothing written, HA untouched"

setup 0 0 0; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "existing jarvis-home.js stops (rollback would delete it)"
check "$(grep -c 'cat > /config/www/\|docker stop' "$t/calls")" 0 "existing file: nothing written, HA untouched"

setup 0 0; sed -i 's/?v=1/?v=9/' "$t/card/jarvis-eyes-card.js"; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "card importing another home module version stops"
check "$(grep -c 'docker' "$t/calls")" 0 "home module version mismatch stops before any docker call"
exit $fail
