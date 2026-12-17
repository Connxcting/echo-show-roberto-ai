# Jarvis idle home screen (rotating cards) — design

Date: 2026-12-16. Status: approved by Jonathan ("that sounds right, run with it"). Size: small change to an existing card.

## Why
The Echo's idle screen is the eyes plus a thin strip (time, weather, homelab). Jonathan finds it boring and wants it to feel like Alexa's home screen: big cards that rotate on their own, so the family glances at it in the living room.

## Goals
- When Jarvis is idle, rotate 5 full-screen cards, 10 s each:
  1. Big clock and date.
  2. Weather now + next 3 days (`weather.home`).
  3. Homelab: shown ONLY when something is down (red, with the down names). When all is up, a small green dot on the clock card instead. (Changed 2026-12-16 after the panel, his yes.)
  4. TV: "Family Room TV: <app>" from the Vizio media_player; skipped when the TV is off or unavailable.
  5. Newest movie on Jellyfin rated PG-13 or lower, with its poster; skipped when no data. (Rating limit added 2026-12-16 after the panel, his yes: no R/horror posters in front of the kids.)
- Dots show which card is on screen; a tap skips to the next card.
- Wake word / listening / thinking / talking: the eyes come back at once. Cards resume 30 s after the satellite returns to idle.
- Night mode (the Echo's night switch): a dim clock only, no rotation.

## Non-goals
- No calendar or news cards (nothing connected yet; later).
- No new dashboard, no HACS, no separate web app.
- No touch controls beyond tap-to-skip.

## Anti-goals
- Anything that makes the Echo laggy or hot, or slows the eyes reacting to the wake word.
- Cards that show stale or wrong data without saying so (e.g. "all up" when Kuma sensors are missing: hide the card instead).

## Constraints
- Old ARM tablet, ~2 GB RAM, kiosk browser (DashCast). Plain JS web component, no build step.
- HA serves /local with a 31-day cache: bump `?v=` on the resource when deploying.
- Everything local.

## Approaches
1. **Extend the existing eyes card with an idle carousel mode (picked).** One file, already deployed and tested, already reads the satellite, weather, Kuma and night entities, already manages its timers. Smallest change.
2. A second HA dashboard of stock cards plus a script that flips the Echo between dashboards. Rejected: flipping dashboards reloads the page (slow on this device) and stock cards can't auto-rotate without HACS.
3. A separate web page served by DashCast. Rejected: duplicates the HA connection and auth the card already has.
(Approach is Claude's call; Jonathan approved the design as a whole.)

## Left to the builder
- Jellyfin card data source (decided 2026-12-16): the HA Jellyfin integration only exposes a media source and client players (checked home-assistant.io/integrations/jellyfin), so it can't give "newest movie". Instead: a Jellyfin API key (he creates it in the Jellyfin dashboard; it goes into HA secrets.yaml without being printed) and an HA REST sensor that asks Jellyfin's /Items for the newest Movie (sortBy DateCreated desc, limit 1, rating PG-13 or lower; filter param verified live against his server before relying on it). Poster from Jellyfin's image endpoint, scaled small (maxWidth ~400). Card hides itself when there is no data.
- Build rules from the panel (Claude's calls, his yes "do what you think works best"): clock ~140 px, nothing under 28 px; ~300 ms opacity fade, no slides; the whole screen is the tap-to-skip target; build the card DOM once and toggle visibility (no rebuild per tick); pause the eyes animation while cards show; reload the page once a night at 3 AM as a backstop. Rejected panel ideas: kiosk flags like --no-sandbox, localStorage HTML caching, a single-canvas renderer.
- Later, not v1 (need setup first): next alarm/timer line, who's-home card.
- Pure helpers (which cards are active, next index, resume timing) get unit tests in `card/jarvis-eyes-card.test.mjs`; `preview.html` gets a carousel preview to check before deploying.
- Panel answers: Desktop "Jarvis Home Screen Panel 2026-12-16".
