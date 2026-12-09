#!/usr/bin/env bash
# Forced command for Home Assistant's SSH key: restart one allowlisted container, nothing else.
# authorized_keys: command="/home/ramospi/bin/jarvis-restart.sh",from="127.0.0.1",no-pty,no-port-forwarding,no-agent-forwarding,no-X11-forwarding ssh-ed25519 ...
# Home Assistant and Pi-hole are deliberately absent.
set -u
ALLOWED="grocy homebox wallos actual lubelogger papra forgejo homepage donetick opencloud uptime-kuma whisper piper dashcast vaultwarden"
app="${SSH_ORIGINAL_COMMAND:-}"
for a in $ALLOWED; do
  if [ "$app" = "$a" ]; then
    logger -t jarvis-restart "restarting $app" 2>/dev/null || true
    "${DOCKER:-docker}" restart "$app" >/dev/null && echo "restarted $app" && exit 0
    echo "restart of $app failed" >&2; exit 1
  fi
done
echo "not allowed: $app" >&2
exit 2
