# Jarvis idle home screen (rotating cards) — design

Date: 2026-12-16. Status: approved by Jonathan ("that sounds right, run with it"). Size: small change to an existing card.

## Why
The Echo's idle screen is the eyes plus a thin strip (time, weather, homelab). Jonathan finds it boring and wants it to feel like Alexa's home screen: big cards that rotate on their own, so the family glances at it in the living room.

## Goals
- When Jarvis is idle, rotate 5 full-screen cards, 10 s each:
  1. Big clock and date.
  2. Weather now + next 3 days (`weather.home`).
  3. Homelab: "All N up" from the Uptime Kuma sensors; red with the down names when anything is down.
  4. TV: "Family Room TV: <app>" from the Vizio media_player; skipped when the TV is off or unavailable.
  5. Newest movie on Jellyfin with its poster; skipped when no data.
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
- Jellyfin card data source: HA has no Jellyfin integration yet. Either add the Jellyfin integration in HA (his UI step) or skip card 5 until it exists. Card must hide itself when there is no data.
- Exact fonts, colors and transitions: match the eyes card's dark style; big type readable across the room; simple fade, no heavy animation.
- Pure helpers (which cards are active, next index, resume timing) get unit tests in `card/jarvis-eyes-card.test.mjs`; `preview.html` gets a carousel preview to check before deploying.
- Panel review (2026-12-16) may add tweaks; fold in only what fits the goals above.
