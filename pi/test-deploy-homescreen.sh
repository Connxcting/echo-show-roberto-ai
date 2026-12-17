#!/usr/bin/env bash
# Self-check for deploy-homescreen.sh. Fake docker + curl on PATH, fake HOME: nothing real is touched.
# Rule it enforces: a script that stops HA must start it again if a later step fails.
set -u
here=$(cd "$(dirname "$0")" && pwd)
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
fail=0
check() { if [ "$1" = "$2" ]; then echo "ok   $3"; else echo "FAIL $3 (got '$1', want '$2')"; fail=1; fi; }

setup() {  # $1 = exit code of the storage step (docker run ... python3)
  rm -rf "$t"/*; mkdir -p "$t/bin" "$t/home" "$t/dep"
  echo fakekey > "$t/home/.jellyfin-ha-key"
  echo "a: 1" > "$t/dep/home_screen_config.yaml"; echo "//card" > "$t/dep/jarvis-eyes-card.js"
  cp "$here/deploy-homescreen.sh" "$t/dep/"
  cat > "$t/bin/docker" <<EOF
#!/bin/sh
echo "docker \$*" >> "$t/calls"
cat > /dev/null 2>&1   # swallow piped input like the real one
case "\$*" in
  *"grep -q"*) exit 1 ;;                       # guards: nothing deployed yet
  "run "*"python3"*) exit $1 ;;                # storage step
esac
exit 0
EOF
  printf '#!/bin/sh\nexit 0\n' > "$t/bin/curl"; chmod +x "$t/bin/docker" "$t/bin/curl"
  touch "$t/calls"
}
run() { JELLYFIN_BASE="http://jellyfin.example:8096" HOME="$t/home" PATH="$t/bin:$PATH" bash "$t/dep/deploy-homescreen.sh" > "$t/out" 2>&1 < /dev/null; }

setup 1; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "storage failure exits non-zero"
check "$(grep -c '^docker start homeassistant' "$t/calls")" 1 "storage failure still starts HA"
check "$(grep -c 'entrypoint sh' "$t/calls")" 1 "storage failure restores the backups"
check "$(grep -n 'docker stop\|docker start' "$t/calls" | head -1 | grep -c stop)" 1 "stop comes before start"

setup 0; run; rc=$?
check "$rc" 0 "happy path exits 0"
check "$(grep -c '^docker start homeassistant' "$t/calls")" 1 "happy path starts HA once"
check "$(grep -c 'entrypoint sh' "$t/calls")" 0 "happy path restores nothing"
# Repo layout: inputs in ../ha-config and ../card, nothing next to the script.
setup 0; mkdir -p "$t/ha-config" "$t/card"
mv "$t/dep/home_screen_config.yaml" "$t/ha-config/"; mv "$t/dep/jarvis-eyes-card.js" "$t/card/"
run; rc=$?
check "$rc" 0 "repo layout finds ha-config/ and card/ files"
setup 0; mv "$t/dep/jarvis-eyes-card.js" "$t/card-elsewhere.js"; run; rc=$?
check "$([ $rc -ne 0 ] && echo nonzero)" nonzero "missing card stops"
check "$(grep -c 'docker stop' "$t/calls")" 0 "missing card stops before HA is touched"
exit $fail
