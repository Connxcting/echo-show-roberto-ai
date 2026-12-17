# Jarvis Idle Home Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When Jarvis is idle, the Echo rotates big home-screen cards (clock, weather, homelab-when-down, TV, newest family-safe movie); the eyes return the moment Jarvis wakes.

**Architecture:** One new HA REST sensor fetches the newest PG-13-or-lower movie from Jellyfin. The existing `jarvis-eyes-card.js` gains pure helper functions (tested in node) and a cards layer built once, shown over the eyes while idle, fading between cards every 10 s.

**Tech Stack:** Plain JS web component (no build), node `assert` self-check, Home Assistant YAML (REST sensor, secrets), pytest + jinja2 for the template.

**Spec:** `docs/superpowers/specs/2026-12-16-idle-home-screen-design.md`

## Global Constraints

- Cards 10 s each; resume 30 s after the satellite returns to idle; night mode = dim clock only, no rotation.
- Homelab card shows ONLY when something is down; otherwise a small green dot on the clock card.
- Movie: rated PG-13 or lower; unrated movies are skipped; card hidden when no movie.
- Clock ~140 px, no text under 28 px; ~300 ms opacity fade, no slides; whole screen taps to next card.
- Build card DOM once and toggle visibility; pause eye animations while cards show; reload the page once a night at 3 AM.
- `card/jarvis-eyes-card.js` stays one file under 500 lines (HA caches /local 31 days; bump the resource `?v=` on deploy).
- Jellyfin key never printed; it lives in `~/.jellyfin-ha-key` (Pi) and HA `secrets.yaml` only.

## Review Focus

1. Satellite `unavailable` (Echo offline) → no cards, offline eyes as today. Test in Task 2 (`showCards`).
2. Weather entity missing/unavailable → weather card skipped, rotation keeps going. Test in Task 2 (`activeCards`).
3. TV state `off`/`unavailable`/`standby` → TV card skipped. Test in Task 2.
4. Kuma integration missing (0 monitors) → no green dot, no homelab card, no error. Test in Task 2.
5. Jellyfin returns only unrated or R movies → sensor state `none`, movie card skipped. Test in Task 1 (template) and Task 2.

---

### Task 1: Newest-movie sensor in Home Assistant

**Files:**
- Create: `ha-config/home_screen_config.yaml` (appended to HA `configuration.yaml`, same pattern as `homelab_config.yaml`)
- Test: `ha-config/test_home_screen.py`

**Interfaces:**
- Produces: `sensor.jarvis_newest_movie` — state = movie title or `none`; attribute `Items` (Jellyfin's 10 newest movies at PG-13 or lower; REST sensors can't template attributes, checked in HA core rest/schema.py 2026-12-16). The card picks the first item with a non-empty `OfficialRating` via `newestMovie(hass, cfg)` (Task 2) and builds the poster URL `<jellyfin>/Items/<item_id>/Images/Primary?maxWidth=400` from its own config key `jellyfin` (set in the Echo's dashboard config on the Pi, never in the repo).

- [ ] **Step 1: Write the failing test** `test_movie_template` in `ha-config/test_home_screen.py`: load the YAML, take the `rest` sensor's `value_template` and `json_attributes_template`-style poster template, render with jinja2 against fake `value_json`:
  - `{"Items":[{"Name":"Sintel","OfficialRating":"PG","Id":"abc","ProductionYear":2010}]}` → state `Sintel`, attribute `item_id` = `abc`
  - first item unrated, second `PG-13` → picks the second
  - all unrated or `{"Items":[]}` → `none`
  - also assert the URL constant `NEWEST_MOVIE_QUERY` exported by the test module (copied into secrets.yaml at deploy with the base URL in front) contains `MaxOfficialRating=PG-13`, `SortBy=DateCreated`, `SortOrder=Descending`, `IncludeItemTypes=Movie`, `Recursive=true`, `Limit=10`, and the header uses `!secret jellyfin_ha_auth`.
- [ ] **Step 2: Run** `cd ha-config && python3 -m pytest test_home_screen.py -q` → FAIL (file missing).
- [ ] **Step 3: Write `home_screen_config.yaml`**: one `rest:` resource (scan_interval 1800, timeout 10) at `resource: !secret jellyfin_newest_movie_url` (the full `/Items?...` URL lives in secrets.yaml, so no LAN IP in the repo; the test checks the query string from a sample constant in the test instead) with header `Authorization: !secret jellyfin_ha_auth`, one sensor `Jarvis newest movie` (unique_id `jarvis_newest_movie`) whose templates pick the first item with a non-empty `OfficialRating`. YAML must load with a `!secret` constructor in the test (register a dummy one).
- [ ] **Step 4: Run** the test → PASS. Also `python3 -m pytest ha-config -q` → all pass.
- [ ] **Step 5: Deploy (HA restart, done together with Task 4 deploy if same session):** back up `configuration.yaml` and `secrets.yaml` as `*.bak-2026-12-16-homescreen`; append `jellyfin_ha_auth: 'MediaBrowser Token="<key>"'` and `jellyfin_newest_movie_url: '<base>/Items?<NEWEST_MOVIE_QUERY>'` to `secrets.yaml` by reading `~/.jellyfin-ha-key` inside a pipe (never echo); append the YAML; `ha core check`-equivalent: `docker exec homeassistant python -m homeassistant --script check_config -c /config` → no errors; restart HA.
- [ ] **Step 6: Verify** after restart: entity registry/state shows `sensor.jarvis_newest_movie` = `Sintel` (read via `docker exec` on `.storage`/API with existing read access; if blocked, Jonathan checks Developer Tools > States).
- [ ] **Step 7: Commit** `ha-config/home_screen_config.yaml ha-config/test_home_screen.py`.

### Task 2: Pure helpers for the cards

**Files:**
- Modify: `card/jarvis-eyes-card.js` (exports only; no DOM)
- Test: `card/jarvis-eyes-card.test.mjs`

**Interfaces:**
- Consumes: `kumaSummary(hass)` (existing), `moodFor` (existing), `DEFAULTS` gains `tv: "media_player.family_room_tv"`, `movie: "sensor.jarvis_newest_movie"`.
- Produces:
  - `activeCards(hass, cfg) -> string[]` from `["clock","weather","homelab","tv","movie"]` in that order; `clock` always; `weather` if state not unavailable/unknown/missing; `homelab` only if `kumaSummary(hass).down.length > 0`; `tv` only if state not in `off, standby, unavailable, unknown` and missing; `movie` only if state exists and ≠ `none`/`unavailable`/`unknown`.
  - `nextIndex(i, n) -> number` = `(i + 1) % n`, `0` when `n <= 0`.
  - `showCards(satState, night, idleSinceMs, nowMs) -> "cards" | "eyes" | "night"`: `night` → `"night"` (unless satellite busy); satellite not `idle` → `"eyes"`; unavailable/unknown/undefined → `"eyes"`; idle less than 30 000 ms → `"eyes"`; else `"cards"`.
  - `newestMovie(hass, cfg) -> {id, name, rating, year} | null`: first item in the movie sensor's `Items` attribute with a non-empty `OfficialRating`; `null` if none, sensor missing, or config `jellyfin` unset.
  - `RESUME_MS = 30000`, `CARD_MS = 10000`.

- [ ] **Step 1: Write failing asserts** in the test file for every rule above, including Review Focus 1–5 (unavailable satellite → `"eyes"`; weather missing → no `"weather"`; TV `off`/`standby`/`unavailable` → no `"tv"`; Kuma 0 monitors → no `"homelab"`; movie `none` → no `"movie"`), `showCards("idle", false, 0, 29999) === "eyes"`, `showCards("idle", false, 0, 30000) === "cards"`, `showCards("listening", true, 0, 99999) === "eyes"`, `nextIndex(4,5)===0`, `nextIndex(0,0)===0`.
- [ ] **Step 2: Run** `node card/jarvis-eyes-card.test.mjs` → FAIL (not exported).
- [ ] **Step 3: Implement** the four exports in `card/jarvis-eyes-card.js`.
- [ ] **Step 4: Run** → `all checks passed … home screen checks passed`.
- [ ] **Step 5: Commit** both files.

### Task 3: Cards layer in the card

**Files:**
- Modify: `card/jarvis-eyes-card.js`, `card/preview.html`

**Interfaces:**
- Consumes: Task 2 exports; `newestMovie(hass, cfg) -> {id, name, rating, year} | null` (Task 2); card config `jellyfin` (base URL; movie card skipped when unset).
- Produces: host attribute `view` = `cards|eyes|night`; preview `?view=cards&card=<name>`.

- [ ] **Step 1:** Add a `.cards` layer to `HTML` (absolute, full screen, above the SVG) with one section per card name, a `.dots` row, built once. Clock card: time ~140 px, date ≥ 36 px, green dot when Kuma total > 0 and none down. Weather card: now temp + condition, next 3 days from `hass.connection.subscribeMessage(cb, {type: "weather/subscribe_forecast", forecast_type: "daily", entity_id})` (subscribe once in `connectedCallback`/first hass, unsubscribe in `disconnectedCallback`). Homelab card: red, "N down" + names. TV card: "Family Room TV" + app (`source` attribute, else state). Movie card: one reused `<img>` (URL from config `jellyfin` + movie `id`) (src only changes when the URL changes) + title + year + rating.
- [ ] **Step 2:** In `set hass`, compute `view` via `showCards` (track `_idleSince` when satellite state becomes `idle`); set host attribute; CSS: `:host([view=cards]) .cards {opacity:1}`, `transition: opacity .3s`; `:host([view=cards]) .eye {animation-play-state: paused}`; `_blink`/`_glance` return early unless `view=eyes`. `night` view shows only a dim clock (opacity ≤ .35).
- [ ] **Step 3:** Rotation: one tracked timeout (`_later`) every `CARD_MS`; recompute `activeCards` each step; fade by toggling a `.on` class; dots mirror the list. Whole `.cards` layer `pointerup` → next card now and restart the 10 s timer. When view leaves `cards`, stop rotating; when it returns, start at the clock.
- [ ] **Step 4:** 3 AM reload: in `connectedCallback`, `_later(() => location.reload(), msUntilNext3am)` using `hass.config.time_zone`-independent local math is fine (dashcast may run UTC: compute from `toLocaleString` with the HA time zone).
- [ ] **Step 5:** `preview.html`: accept `?view=cards` (fake satellite idle long ago), add fake `media_player.family_room_tv` (`on`, source `Hulu`), `sensor.jarvis_newest_movie` (Sintel) and `jellyfin` config from a `?jellyfin=` URL param (not committed), and a fake `connection.subscribeMessage` returning 3 days.
- [ ] **Step 6: Verify:** `node card/jarvis-eyes-card.test.mjs` passes; `wc -l card/jarvis-eyes-card.js` < 500; open preview in headless Chrome (chrome-devtools MCP) at 1280×800 for `?view=cards` and `?mood=listening`, screenshot each card; check console has no errors and only one rotation timer exists after 3 cycles. Show Jonathan the screenshots before deploying.
- [ ] **Step 7: Commit** both files.

### Task 4: Deploy to the Echo

**Files:** none in repo except `README.md` (one line under the eyes section) and `docs/error-log.md` only if something breaks.

- [ ] **Step 1:** With Jonathan's OK: back up `/config/www/jarvis-eyes-card.js` and `.storage/lovelace_resources` as `*.bak-2026-12-16-homescreen`; `docker cp` the new card in; with HA stopped (same stop as Task 1 Step 5) change the resource URL `?v=1` → `?v=2` and add `jellyfin: <base>` to the jarvis-eyes dashboard card config (backup `lovelace.jarvis_eyes.bak-2026-12-16-homescreen`); start HA.
- [ ] **Step 2: Verify:** HA up; `docker compose up -d --force-recreate dashcast` if the Echo still shows the old card; Jonathan confirms on the Echo: cards rotate, tap skips, "Hey Jarvis" brings the eyes back, cards return ~30 s after.
- [ ] **Step 3:** Commit README line; push to GitHub only with his OK (public repo: no LAN IP, tailnet name or key in any committed file; this repo has NO pre-push scrub hook yet: add ~/tools/scrub-check as `.git/hooks/pre-push` before any push).
