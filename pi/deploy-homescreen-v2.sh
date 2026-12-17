#!/bin/bash
# Deploy home screen v2 "Afterglow" + music card (docs/design/home-screen-v2). Runs on the Pi as ramospi.
# Copies the card, its home-screen module (look + icons) and the bundled font to HA /config/www, then bumps the dashboard
# resource from ?v=2 to ?v=3 so dashcast's Chrome loads the new card past HA's 31-day /local cache.
# Inputs: next to this script (Pi copy) or the repo's card/ and card/fonts/ folders (run from pi/).
# Rollback: copy the *.bak-2026-12-17-homescreen-v2 files back, delete jarvis-home.js and
# jarvis-condensed.ttf from /config/www, restart HA.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
TAG=bak-2026-12-17-homescreen-v2
HA="docker exec -i homeassistant"
CFG="$HOME/stack/homeassistant/config"

pick() { if [ -s "$HERE/$1" ]; then echo "$HERE/$1"; else echo "$HERE/../$2/$1"; fi; }
CARD=$(pick jarvis-eyes-card.js card)
HOME_JS=$(pick jarvis-home.js card)
FONT=$(pick jarvis-condensed.ttf card/fonts)
for f in "$CARD" "$HOME_JS" "$FONT"; do [ -s "$f" ] || { echo "missing $f"; exit 1; }; done
grep -q 'from "./jarvis-home.js?v=1"' "$CARD" || { echo "card does not import jarvis-home.js?v=1, stopping"; exit 1; }
$HA grep -q 'jarvis-eyes-card.js?v=2"' /config/.storage/lovelace_resources \
  || { echo "dashboard resource is not jarvis-eyes-card.js?v=2 (already deployed?), stopping"; exit 1; }
# Rollback deletes these two, so they must be new: never overwrite (and later delete) a file we didn't put there
for f in jarvis-home.js jarvis-condensed.ttf; do
  if $HA test -e "/config/www/$f"; then echo "/config/www/$f already exists, stopping"; exit 1; fi
done

echo "== backups"
$HA sh -c "cp -p /config/www/jarvis-eyes-card.js /config/www/jarvis-eyes-card.js.$TAG && cp -p /config/.storage/lovelace_resources /config/.storage/lovelace_resources.$TAG"

restore_files() { # HA running: put the old card back and remove the new files
  echo "== restoring backups"
  $HA sh -c "cp -p /config/www/jarvis-eyes-card.js.$TAG /config/www/jarvis-eyes-card.js && rm -f /config/www/jarvis-home.js /config/www/jarvis-condensed.ttf"
}

echo "== card, home module, font"
$HA sh -c 'cat > /config/www/jarvis-eyes-card.js' < "$CARD"
$HA sh -c 'cat > /config/www/jarvis-home.js' < "$HOME_JS"
$HA sh -c 'cat > /config/www/jarvis-condensed.ttf' < "$FONT"
for f in jarvis-eyes-card.js jarvis-home.js jarvis-condensed.ttf; do
  $HA test -s "/config/www/$f" || { echo "copy of $f failed"; restore_files; exit 1; }
done

echo "== stop HA, bump resource to ?v=3, start HA"
# If anything fails while HA is stopped, put every backup back and start HA again (error-log rule 5).
HA_STOPPED=0
on_exit() {
  rc=$?
  if [ "$HA_STOPPED" = 1 ]; then
    echo "== failed while HA was stopped: restoring backups and starting HA"
    docker run --rm --entrypoint sh -v "$CFG:/c" ghcr.io/home-assistant/home-assistant:stable -c "
      cp -p /c/www/jarvis-eyes-card.js.$TAG /c/www/jarvis-eyes-card.js || echo '!! could not restore the card'
      cp -p /c/.storage/lovelace_resources.$TAG /c/.storage/lovelace_resources || echo '!! could not restore lovelace_resources'
      rm -f /c/www/jarvis-home.js /c/www/jarvis-condensed.ttf" || echo "!! restore failed: copy the *.$TAG files back by hand"
    docker start homeassistant > /dev/null || echo "!! HA did not start: run 'docker start homeassistant'"
  fi
  exit $rc
}
trap on_exit EXIT
HA_STOPPED=1
docker stop homeassistant > /dev/null
docker run --rm -i --entrypoint python3 -v "$CFG/.storage:/s" ghcr.io/home-assistant/home-assistant:stable - <<'PY'
import json
p = "/s/lovelace_resources"; d = json.load(open(p))
hits = 0
for item in d["data"]["items"]:
    if item["url"] == "/local/jarvis-eyes-card.js?v=2":
        item["url"] = "/local/jarvis-eyes-card.js?v=3"; hits += 1
assert hits == 1, f"expected one jarvis-eyes-card resource at ?v=2, found {hits}"
json.dump(d, open(p, "w"), indent=2)
print("resource now ?v=3")
PY
docker start homeassistant > /dev/null
HA_STOPPED=0
echo "== waiting for HA"
for i in $(seq 1 36); do
  if curl -fsS -m 3 -o /dev/null http://127.0.0.1:8123/manifest.json; then
    echo "HA up after ~$((i*5)) s. Next: docker compose up -d --force-recreate dashcast (in ~/stack)"; exit 0
  fi
  sleep 5
done
echo "HA did not answer within 3 minutes"; exit 1
