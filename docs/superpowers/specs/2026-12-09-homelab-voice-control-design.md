# Homelab voice control: design (short)

Date: 2026-12-09. Approved in chat ("go") from the feature description: a spoken status report, a restart
that asks for confirmation first, and outage alerts with red eyes and a spoken warning.

## Intent
Jarvis can do something Alexa can't: report on his homelab and act on it. It also makes a strong
demo and interview story (monitoring, automation, least-privilege access).

## Behavior
1. "Hey Jarvis, is everything up?" (or "status report", "is anything down"). Jarvis answers with how many
   services are up, names any that are down, and gives the Pi's temperature. This is handled locally in
   Home Assistant and never reaches the LLM.
2. "Hey Jarvis, restart Grocy." Jarvis asks back: "Restart Grocy? Say confirm restart within 30 seconds."
   On "confirm restart" it restarts the container and says so. An app that isn't on the allowlist gets
   "I'm not allowed to restart that." Home Assistant itself and Pi-hole (not a container) can never be
   restarted this way.
3. When a Kuma monitor goes down, the eyes turn red and worried. During the day Jarvis says
   "Heads up, Grocy just went down." He also hears when it comes back up. At night there are no spoken
   alerts, only the eyes.

## How (my calls)
- Restarts go over SSH from the HA container to `ramospi@127.0.0.1`, using a dedicated key. The
  authorized_keys entry is locked to one forced command, `~/bin/jarvis-restart.sh`, with no pty, no
  forwarding and `from="127.0.0.1"`. That script checks the app name against its own allowlist and
  then runs `docker restart`. HA never gets the Docker socket, which would mean root on the Pi.
- The allowlist is checked twice: once by HA (to map spoken names to containers) and once by the script.
- Confirmation is a two-step voice flow: an `input_text` helper holds the pending app and the time it was
  asked. A short distinctive phrase ("confirm restart") is used instead of a bare "yes", so it can't
  catch yes/no answers meant for Hermes.
- A template sensor `sensor.kuma_down_count` holds the names of down monitors as an attribute. It drives
  the alerts.
- In the eyes card, `moodFor` gets an alert input: idle plus something down shows the "worried" mood,
  which beats "sleepy".

## Non-goals
Stopping or deleting containers, any action on the host OS, restarting by text from outside the house.
