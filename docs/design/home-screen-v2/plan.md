# Home screen v2: design team plan (2026-12-16)

**Ask (Jonathan):** the idle home screen cards work on the Echo but "look so basic". A team for design,
front end and back end to help with the design.

**Current state:** `card/jarvis-eyes-card.js` (381 lines) draws the cards: clock + status dot, weather
now + 3 days, homelab (only when down), TV app, newest Jellyfin movie, night clock. Plain text on
near-black, system font, no icons. Screenshots: Desktop "Jarvis Home Screen Preview" (1-clock ... 7-night).
Screen: Echo Show 8, 1280x800, seen from across a room. Spec: `docs/superpowers/specs/2026-12-16-idle-home-screen-design.md`.

**Team (readers in parallel, each writes only its own file; no one edits card/ or ha-config/ yet):**

| Agent | Output | Owns |
|-------|--------|------|
| design | 2 visual directions, each a static HTML mockup of the 5 cards with sample data | `docs/design/home-screen-v2/design/` |
| frontend | What the Echo's browser can handle + how to build it inside the card | `docs/design/home-screen-v2/frontend.md` |
| backend | Which richer data HA/Jellyfin/Kuma already give, cost, and safety | `docs/design/home-screen-v2/backend.md` |

**After:** main session screenshots the mockups at 1280x800, merges the 3 reports, Jonathan picks a
direction. Only then one writer changes `card/` (and `ha-config/` if backend data is added). Nothing
deploys without his OK.

**Update (Jonathan, same night):** "find the skills and plugins, best AI models for this job, complete
it with Codex, you and I review before launching." So after the 3 reports:

| Step | Who / model | Skills + tools |
|------|-------------|----------------|
| 1. Research (running) | 3 agents, Sonnet 5.5 | frontend-design, firecrawl-local, Context7 |
| 2. Pick the stronger direction, merge reports | main session, Opus 5.5 | — |
| 3. Build the new card (one writer) | main session, Opus 5.5 | frontend-design, frontend-ui-engineering, accessibility-engineering, performance-optimization, test-driven-development |
| 4. Screenshots of every card at 1280x800 | main session | Playwright 1.66 (headless) |
| 5. Independent review of code + screenshots | Codex CLI 0.175 (`codex exec --sandbox read-only`, high reasoning, ChatGPT plan) | — |
| 6. Fix Codex findings, re-test | main session | — |
| 7. Review together, then deploy | Jonathan + main session | deploy only after his OK, with backups + rollback |

**Limits for all:** no HA API calls, no reading `.env`/secrets, no changes on the Pi, no commits.
