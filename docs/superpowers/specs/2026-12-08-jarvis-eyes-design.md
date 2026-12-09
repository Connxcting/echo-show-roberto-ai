# Jarvis eyes: design (short)

Date: 2026-12-08. Status: waiting for approval.

## Intent
Jarvis's Echo Show 8 shows a pair of animated eyes the whole time, the way the Chives build does. The eyes
react to Jarvis's voice: they look awake when Jarvis hears the wake word, look busy while it thinks, and
move with the answer. The other things he asked for (Uptime Kuma status and weather) sit on the same screen.

## Goals
- Eyes on screen whenever nothing else is up: they blink and glance around now and then.
- Eyes react to `assist_satellite.living_room_roberto_ai_assist_satellite` states:
  idle / listening / processing / responding.
- A small strip under the eyes: weather (temperature and condition) and a Kuma status chip (all up, or N down).
- Original eye art. It must not copy the Chives artwork.

## Non-goals
- Lip sync to the audio level (the dashboard does not get the audio).
- Camera or face tracking.
- Changes to the TECHO5 firmware, and no TECHO5 add-on.

## Anti-goals
- Breaking voice, Pi-hole or any app already running on the Pi.
- A screen that streams nonstop and heats the Pi or the Echo. The eyes hold still most of the time and
  move in short bursts. dashcast only sends the parts of the picture that change.

## Approaches
1. Built-in TECHO5 Face turn screen: needs no code, but it only appears during a voice request. Rejected
   because he wants the eyes up the whole time.
2. **Chosen:** a custom Home Assistant dashboard card streamed by dashcast. It reads Home Assistant states
   directly, so it needs no extra server.
3. A TECHO5 add-on with eye frames: add-ons have to come from TECHO5's catalog, so sideloading one is risky.
   Rejected.

Within option 2, the card reads Home Assistant states itself. A "Web: page" in dashcast was the
alternative, but dashcast opens web pages with no Home Assistant access, so that page would need a
second server to learn the voice state.

## Design
- `jarvis-eyes-card.js`: a plain custom element with no build step. Home Assistant gives it live states
  through `hass`. It draws the eyes with SVG and CSS. Its config holds the satellite entity, the weather
  entity and the Kuma entities.
- A **Jarvis** dashboard in panel view, holding that one card. TECHO5's "Dashboard without its header"
  setting hides Home Assistant's top bar.
- The card file goes in `~/stack/homeassistant/config/www/` (served at `/local/`). It is registered as a
  dashboard resource.
- dashcast runs in `~/stack/docker-compose.yml`, bound to the Pi's LAN address `192.168.1.83:9555`. It
  signs in as a new **non-admin** HA user (he makes the user and the token). The token and key go in
  `~/stack/.env`.
- Kuma data comes from Home Assistant's own Uptime Kuma integration (he adds it in the UI).
- Echo settings:
  - Dashboard = Streamed
  - Dashboard to show = Jarvis
  - Dashboard when idle = on
  - Dashboard without its header = on
  - Turn screen = Cue light (keeps the eyes on screen during a request)
- Night: the card dims the eyes and shows sleepy eyelids during the Echo's night hours.
- Self-check: a small Node test that the state-to-expression mapping covers every satellite state.

## Left to the builder
- Eye shape, colors and timing. Keep it simple, readable from across a room, and on a dark background.
- How each state looks, as long as the four states are easy to tell apart.
