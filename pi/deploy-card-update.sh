#!/bin/bash
# Update the Jarvis home screen card on the Pi (runs as ramospi), for any change after home screen v2.
# Copies card/jarvis-eyes-card.js and card/jarvis-home.js to HA /config/www, then bumps the dashboard resource
# /local/jarvis-eyes-card.js?v=N to ?v=N+1 so dashcast's Chrome skips HA's 31-day /local cache.
# Before running: bump the ?v= in the card's import of jarvis-home.js whenever jarvis-home.js changed.
# Inputs: next to this script (Pi copy) or the repo's card/ folder (run from pi/).
# Rollback: copy the *.$TAG files back (card, home module, lovelace_resources) and restart HA.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
TAG=bak-$(date +%Y-%m-%d-%H%M)-card-update
HA="docker exec -i homeassistant"
CFG="$HOME/stack/homeassistant/config"

pick() { if [ -s "$HERE/$1" ]; then echo "$HERE/$1"; else echo "$HERE/../card/$1"; fi; }
CARD=$(pick jarvis-eyes-card.js)
HOME_JS=$(pick jarvis-home.js)
for f in "$CARD" "$HOME_JS"; do [ -s "$f" ] || { echo "missing $f"; exit 1; }; done
grep -q 'from "./jarvis-home.js?v=[0-9]*"' "$CARD" || { echo "card does not import jarvis-home.js?v=N, stopping"; exit 1; }
# Same home-module version as the live card but different content = the import ?v= was not bumped
NEW_V=$(grep -o 'jarvis-home.js?v=[0-9]*' "$CARD" | head -1)
if $HA grep -q "$NEW_V" /config/www/jarvis-eyes-card.js && ! $HA cmp -s /config/www/jarvis-home.js - < "$HOME_JS"; then
  echo "jarvis-home.js changed but the card still imports $NEW_V: bump that ?v= first, stopping"; exit 1
fi
$HA grep -q '"/local/jarvis-eyes-card.js?v=[0-9]*"' /config/.storage/lovelace_resources \
  || { echo "no /local/jarvis-eyes-card.js?v=N dashboard resource, stopping"; exit 1; }

echo "== backups ($TAG)"
$HA sh -c "for f in www/jarvis-eyes-card.js www/jarvis-home.js .storage/lovelace_resources; do cp -p /config/\$f /config/\$f.$TAG; done"
restore_files() { $HA sh -c "for f in www/jarvis-eyes-card.js www/jarvis-home.js; do cp -p /config/\$f.$TAG /config/\$f; done"; }

echo "== card and home module"
$HA sh -c 'cat > /config/www/jarvis-eyes-card.js' < "$CARD"
$HA sh -c 'cat > /config/www/jarvis-home.js' < "$HOME_JS"
for f in jarvis-eyes-card.js jarvis-home.js; do
  $HA test -s "/config/www/$f" || { echo "copy of $f failed, restoring"; restore_files; exit 1; }
done

echo "== stop HA, bump the card resource, start HA"
HA_STOPPED=0
on_exit() { # anything failing while HA is stopped: put every backup back and start HA (error-log rule 5)
  rc=$?
  if [ "$HA_STOPPED" = 1 ]; then
    echo "== failed while HA was stopped: restoring backups and starting HA"
    docker run --rm --entrypoint sh -v "$CFG:/c" ghcr.io/home-assistant/home-assistant:stable -c "
      for f in www/jarvis-eyes-card.js www/jarvis-home.js .storage/lovelace_resources; do
        cp -p /c/\$f.$TAG /c/\$f || echo \"!! could not restore \$f\"; done" || echo "!! restore failed: copy the *.$TAG files back by hand"
    docker start homeassistant > /dev/null || echo "!! HA did not start: run 'docker start homeassistant'"
  fi
  exit $rc
}
trap on_exit EXIT
HA_STOPPED=1
docker stop homeassistant > /dev/null
docker run --rm -i --entrypoint python3 -v "$CFG/.storage:/s" ghcr.io/home-assistant/home-assistant:stable - <<'PY'
import json, re
p = "/s/lovelace_resources"; d = json.load(open(p))
hits = [i for i in d["data"]["items"] if re.fullmatch(r"/local/jarvis-eyes-card\.js\?v=\d+", i["url"])]
assert len(hits) == 1, f"expected one jarvis-eyes-card resource, found {len(hits)}"
v = int(hits[0]["url"].rsplit("=", 1)[1]) + 1
hits[0]["url"] = f"/local/jarvis-eyes-card.js?v={v}"
json.dump(d, open(p, "w"), indent=2)
print(f"resource now ?v={v}")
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
echo "!! Update applied (new card files, dashboard resource bumped), but HA did not answer within 3 minutes."
echo "   Check: docker logs --tail 50 homeassistant. Undo: copy the *.$TAG files back and restart HA."; exit 1
