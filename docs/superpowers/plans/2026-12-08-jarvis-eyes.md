# Jarvis Eyes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Animated eyes, always on the Echo Show 8 screen, that react to Jarvis's voice states, with a weather and Uptime Kuma strip underneath.

**Architecture:** One dependency-free custom Lovelace card (`jarvis-eyes-card.js`). A Home Assistant storage dashboard `jarvis-eyes` (panel view) shows the card. dashcast runs in `~/stack` and streams that dashboard to the Echo as its idle screen.

**Tech Stack:** Vanilla JS custom element with inline SVG and CSS. Node 18+ for the self-check. Docker Compose.

**Spec:** `docs/superpowers/specs/2026-12-08-jarvis-eyes-design.md`

## Global Constraints
- Satellite entity: `assist_satellite.living_room_roberto_ai_assist_satellite`. Weather: `weather.home`. Night: `switch.living_room_roberto_ai_night_mode` (on = night).
- Kuma monitors are found automatically. A monitor is any entity where `hass.entities[id].platform === "uptime_kuma"` and the id ends with `_status`. A monitor counts as down when its state is `down`.
- dashcast port is bound to `192.168.1.83:9555` only. `HA_URL` is `http://172.18.0.1:8123`. Secrets go in `~/stack/.env`.
- Every edit to HA `.storage` is done with HA stopped, after a `.bak-2026-12-08-eyes` backup.
- Original eye art only. Hold still when idle (dashcast streams only the changes).

## Review Focus
- Satellite `unavailable` or missing (Echo offline): show dim gray "offline" eyes. Never throw.
- Uptime Kuma integration not added yet: hide the Kuma chip. Do not show "All up".
- Weather entity missing: hide the weather text.
- A state outside the known list (a future HA state): fall back to idle.
- The card is used with no config: the defaults above apply.

---

### Task 1: Eyes card and self-check
**Files:** Create `card/jarvis-eyes-card.js`, `card/jarvis-eyes-card.test.mjs`
**Produces:**
- `export function moodFor(satState: string|undefined, night: boolean): "idle"|"listening"|"thinking"|"talking"|"sleepy"|"offline"`
- `export function kumaSummary(hass): {total:number, down:string[]}`
- custom element `jarvis-eyes-card`
- [ ] Test: each of idle/listening/processing/responding maps correctly; `night=true` plus idle gives sleepy; unavailable or undefined gives offline; an unknown state gives idle; `kumaSummary` with no Kuma entities gives total 0; one down gives its friendly name.
- [ ] Run `node card/jarvis-eyes-card.test.mjs`. It fails first, then passes.
- [ ] Commit.

### Task 2: Visual preview
- [ ] `card/preview.html` loads the card with a fake `hass` object and has buttons for each mood. Open it in headless Chrome at 1280x800 and screenshot every mood.

### Task 3: Deploy to Home Assistant
- [ ] Copy the card to `~/stack/homeassistant/config/www/` with `docker cp`.
- [ ] Stop HA and back up `.storage`. Add a `lovelace_resources` item `/local/jarvis-eyes-card.js?v=1` (module). Add the `lovelace_dashboards` item `jarvis-eyes` (require_admin false). Add `lovelace.jarvis_eyes` with a panel view holding the card. Start HA.
- [ ] Verify: `curl http://192.168.1.83:8123/local/jarvis-eyes-card.js` returns 200.

### Task 4: dashcast
- [ ] Back up the compose file. Add the `dashcast` service. Add `DASHCAST_KEY` (from `openssl rand -base64 24`) to `.env`. Leave `HA_TOKEN` empty until the user makes the non-admin user.
- [ ] After the token is in, run `docker compose up -d dashcast`. The logs show it listening on 9555.

### Task 5: Hand-off (user steps)
- Make the non-admin user `dashcast` and paste its token into `.env`.
- Add the Uptime Kuma integration.
- Echo setup: dashboard server, Streamed, Jarvis Eyes, Dashboard when idle on, Dashboard without its header on, Turn screen = Cue light.
