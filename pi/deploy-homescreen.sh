#!/bin/bash
# Deploy the Jarvis idle home screen (2026-12-16). Runs on the Pi as ramospi.
# Inputs: home_screen_config.yaml + jarvis-eyes-card.js next to this script (Pi copy),
# else the repo's ha-config/ and card/ folders (run from pi/ in the repo).
# Backs up every file it touches; if HA's config check fails it restores them and stops.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
TAG=bak-2026-12-16-homescreen
BASE="${JELLYFIN_BASE:?set JELLYFIN_BASE to the Jellyfin address, e.g. http://<pi-lan-ip>:8096}" # kept out of the public repo
QUERY="IncludeItemTypes=Movie&Recursive=true&SortBy=DateCreated&SortOrder=Descending&Limit=10&MaxOfficialRating=PG-13&Fields=OfficialRating,ProductionYear"
KEYFILE="$HOME/.jellyfin-ha-key"
HA="docker exec -i homeassistant"

[ -s "$KEYFILE" ] || { echo "Jellyfin key file missing or empty"; exit 1; }
pick() { if [ -s "$HERE/$1" ]; then echo "$HERE/$1"; else echo "$HERE/../$2/$1"; fi; }
CONFIG=$(pick home_screen_config.yaml ha-config)
CARD=$(pick jarvis-eyes-card.js card)
for f in "$CONFIG" "$CARD"; do [ -s "$f" ] || { echo "missing $f"; exit 1; }; done
if $HA grep -q '^rest:' /config/configuration.yaml; then echo "configuration.yaml already has rest:, stopping"; exit 1; fi
if $HA grep -q '^jellyfin_ha_auth:' /config/secrets.yaml; then echo "secrets already has jellyfin_ha_auth, stopping"; exit 1; fi

echo "== backups"
$HA sh -c "cp -p /config/configuration.yaml /config/configuration.yaml.$TAG && cp -p /config/secrets.yaml /config/secrets.yaml.$TAG && cp -p /config/www/jarvis-eyes-card.js /config/www/jarvis-eyes-card.js.$TAG && cp -p /config/.storage/lovelace.jarvis_eyes /config/.storage/lovelace.jarvis_eyes.$TAG && cp -p /config/.storage/lovelace_resources /config/.storage/lovelace_resources.$TAG"

restore() {
  echo "== restoring backups"
  $HA sh -c "cp -p /config/configuration.yaml.$TAG /config/configuration.yaml && cp -p /config/secrets.yaml.$TAG /config/secrets.yaml && cp -p /config/www/jarvis-eyes-card.js.$TAG /config/www/jarvis-eyes-card.js"
}

echo "== secrets (values not printed)"
# Key travels on stdin only; never on a command line or in output.
{ printf '\n# Jarvis home screen (2026-12-16)\n'
  printf "jellyfin_newest_movie_url: '%s/Items?%s'\n" "$BASE" "$QUERY"
  printf "jellyfin_ha_auth: 'MediaBrowser Token=\"%s\"'\n" "$(cat "$KEYFILE")"
} | $HA sh -c 'cat >> /config/secrets.yaml'

echo "== configuration.yaml + card"
{ printf '\n'; cat "$CONFIG"; } | $HA sh -c 'cat >> /config/configuration.yaml'
$HA sh -c 'cat > /config/www/jarvis-eyes-card.js' < "$CARD"

echo "== config check"
if ! $HA python -m homeassistant --script check_config -c /config > /tmp/hs-check.log 2>&1 || grep -qiE "invalid config|failed config|error" /tmp/hs-check.log; then
  grep -iE "invalid|failed|error" /tmp/hs-check.log | grep -v -i "secret" | head -20
  restore; exit 1
fi
echo "config OK"

echo "== stop HA, update dashboard storage, start HA"
# If anything fails while HA is stopped, put every backup back and start HA again.
HA_STOPPED=0
on_exit() {
  rc=$?
  if [ "$HA_STOPPED" = 1 ]; then
    echo "== failed while HA was stopped: restoring backups and starting HA"
    docker run --rm --entrypoint sh -v "$HOME/stack/homeassistant/config:/c" ghcr.io/home-assistant/home-assistant:stable -c "
      for f in configuration.yaml secrets.yaml www/jarvis-eyes-card.js .storage/lovelace.jarvis_eyes .storage/lovelace_resources; do
        cp -p /c/\$f.$TAG /c/\$f || echo \"!! could not restore \$f\"
      done" || echo "!! restore failed: copy the *.$TAG files back by hand"
    docker start homeassistant > /dev/null || echo "!! HA did not start: run 'docker start homeassistant'"
  fi
  exit $rc
}
trap on_exit EXIT
HA_STOPPED=1
docker stop homeassistant > /dev/null
docker run --rm -i --entrypoint python3 -e BASE="$BASE" -v "$HOME/stack/homeassistant/config/.storage:/s" ghcr.io/home-assistant/home-assistant:stable - <<'PY'
import json, os
p = "/s/lovelace_resources"; d = json.load(open(p))
for item in d["data"]["items"]:
    if item["url"].startswith("/local/jarvis-eyes-card.js"):
        item["url"] = "/local/jarvis-eyes-card.js?v=2"
json.dump(d, open(p, "w"), indent=2)
p = "/s/lovelace.jarvis_eyes"; d = json.load(open(p))
for view in d["data"]["config"]["views"]:
    for card in view.get("cards", []):
        if card.get("type") == "custom:jarvis-eyes-card":
            card["jellyfin"] = os.environ["BASE"]
json.dump(d, open(p, "w"), indent=2)
print("storage updated")
PY
docker start homeassistant > /dev/null
HA_STOPPED=0
echo "== waiting for HA"
for i in $(seq 1 36); do
  if curl -fsS -m 3 -o /dev/null http://127.0.0.1:8123/manifest.json; then echo "HA up after ~$((i*5)) s"; exit 0; fi
  sleep 5
done
echo "HA did not answer within 3 minutes"; exit 1
