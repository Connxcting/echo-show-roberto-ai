# Home screen v2: front-end feasibility (2026-12-16)

Sources: dashcast and TECHO5 **v1.6.68** source, read locally at `/mnt/c/Users/suppo/Downloads/Echo Show Roberto/techo5-1.6.68/` (paths below are relative to it; the live unit is v1.6.70, diffs unchecked), this repo, and github.com/HuskerMinion/techo5-athena.

**Summary**
- Can animate: **yes, but only small areas.** The page is drawn by headless Chrome on the Pi, not on the Echo, so the Echo's GPU never renders CSS. The Echo only decodes JPEG patches.
- The limit is the stream: every changed 16 px tile is re-encoded and sent. Small, local motion is cheap. Full-screen motion (gradients drifting, whole-card crossfades, video) is not.
- Fonts work: bundle a .woff2 in `/config/www`, but register it on `document`, not inside the card's shadow root.
- Split the card into ES modules is possible, but the deploy script copies one file and `?v=` does not propagate to imports (details in section 4).
- Correction to an existing doc: the 2026-12-16 spec says "Old ARM tablet, kiosk browser" (`docs/superpowers/specs/2026-12-16-idle-home-screen-design.md:29`). That is wrong; see section 1.

## 1. What renders the dashboard (answered, with evidence)

**A real Chrome, on the Pi, in a container. The Echo gets pictures.**
- `dashcast/README.md` (top): "runs a headless Chrome on a machine that can, opens the dashboard at the screen's size, and sends the screen only the parts that change, as pictures, over a connection encrypted with a key".
- Engine: `dashcast/Dockerfile:14` `FROM chromedp/headless-shell:stable` (Chrome headless shell, driven by chromedp). So full modern Chromium CSS/JS, current stable.
- Viewport: `dashcast/browser.go:215` `SetDeviceMetricsOverride(w, h, 1, false)`, device pixel ratio 1, at the size the Echo reports (1280x800). Touch emulation on, dark color scheme forced (`browser.go:221`).
- Software rendering: `dashcast/browser.go:33` `chromedp.DisableGPU`. All painting, blur, shadows and SVG filters run on the **Pi's CPU**, not the Echo's Mali/MT8183.
- Delivery: `dashcast/serve.go:321` `page.StartScreencast()` with PNG frames from Chrome. Per frame dashcast (a) skips it if byte-identical (`serve.go:539`), (b) diffs against the last frame in 16 px tiles (`serve.go:609`), (c) JPEG-encodes only changed rectangles at quality 85 (`serve.go:116`), (d) sends them. Wire format in `serve.go:32-34`: `kindPicture` = x, y, JPEG. The Echo decodes the JPEGs and writes them to the panel (`cmd/fbprobe/main.go:417-433` times that path: decode, scale, write).
- Touch goes the other way: the Echo sends tap/down/move/up and dashcast replays them as Chrome touch events (`dashcast/serve.go:416-426`, `input.DispatchTouchEvent`). Page sees touchstart/touchend and derived pointer events.
- Why animation is possible: the page is a live Chrome page, so CSS animations and timers run (the eyes already animate this way). Whether it looks smooth depends on stream cost, section 2.
- Page lifecycle: when the Echo screen turns off, the tab is parked: stream stopped and page **frozen** so scripts stop (`dashcast/warm.go:20, 190-191`); default kept 5 min (`DASHCAST_WARM_FOR`, README Settings). After that it reloads from scratch with the HA logo first.

## 2. Limits: animation, frame rate, effects, video

What the code enforces (all in `dashcast/serve.go`):
- **Pacing:** after a frame that changed pixels, the next is requested after `busyPace = 40 ms` (`:522`); each unchanged frame doubles the wait up to `idlePace = 1 s` (`:523`). So a moving region has a theoretical ceiling near 25 fps, and a still page costs about one cheap byte-compare per second. Real fps on this Pi: **unknown** (not measured anywhere in the repo). Per-frame cost is PNG encode in Chrome, PNG decode, diff, JPEG encode, all on the Pi (Pi 5 per `docs/error-log.md` and compose; not re-verified).
- **Big change = blurry mode:** if more than 35% of the screen changes in one frame (`soft = 0.35`, `:84`), patches go out at **half size** and are drawn doubled (`serve.go:466`), then re-sent sharp `settle = 250 ms` after motion stops (`:85`, `sharpenNow` `:589`). A continuous full-screen animation therefore never sharpens. Text over it looks soft.
- **Lossless compare:** any 1-bit pixel change marks a tile changed (PNG is compared exactly, comment at `serve.go:319`). Slow gradients, noise, grain, or sub-pixel drift keep the stream "busy" forever and keep the 40 ms pace.
- **JPEG at q85:** smooth dark gradients may band on the Echo. Expected from the codec, **not tested** on this panel.

What is safe, by cost (inferred from the above; none benchmarked on this Pi):
| Kind | Verdict | Why |
|---|---|---|
| Static layout, flat colors, text | free | sent once, then 1 compare/s |
| Clock minute change, a number ticking | cheap | a few tiles; the card already does this |
| Small transform/opacity animation on a region under ~15% of the screen (a pulsing dot, a sliding bar, the eyes) | OK | changed tiles only; the eyes already do it (`jarvis-eyes-card.js:107-135`) |
| Whole-card crossfade (current `.card` opacity .3 s, `:117`) | acceptable, brief | triggers half-size then sharpen once; fine for 0.3 s every 10 s |
| `filter: drop-shadow` / blur on a **static** element | OK | painted once on the Pi CPU; the eyes' glow (`:114`) already works |
| `filter` / `backdrop-filter` / box-shadow on an element that **animates** or sits over one | avoid | re-rasterized every frame in software on the Pi, plus the full area changes |
| SVG filters (feGaussianBlur, turbulence) animated | don't | same, and heavier |
| Infinite full-screen background motion (aurora, particles, gradient shift) | don't | >35% changed, half-size mode, never settles, heats the Pi, violates the spec anti-goal (`docs/superpowers/specs/2026-12-08-jarvis-eyes-design.md:24`) |
| `<video>`, GIF, Lottie | don't | no GPU, JPEG-per-frame stream, no audio path (`--mute-audio`, `browser.go:36`); camera video is a separate TECHO5 feature, not this one |
| Poster `<img>` | fine | already used (`.movie img`, one reused node) |

Echo-side decode cost on athena: **unknown.** `cmd/fbprobe` has a decode benchmark (`-decode`) but no athena numbers in the repo. Chip facts for context: MT8183, 4x A73 + 4x A53, up to 1.99 GHz, 2 GB RAM, 1280x800 panel (techo5-athena README, "Speed" and "The board"). That is not a weak CPU; the narrow part is the Pi doing software rendering and Wi-Fi bandwidth.

## 3. Fonts

- Fonts load in the **Pi's Chrome**, so the Echo needs nothing installed. Image fonts today: `fonts-noto-core` and `fonts-noto-color-emoji` (`dashcast/Dockerfile:16`). `system-ui` therefore resolves to whatever fontconfig picks in that container; the exact face is **unknown** (check with a screenshot).
- Bundling works the normal way: put `fonts/<name>.woff2` in HA `/config/www/` and reference `/local/fonts/<name>.woff2?v=N`. The card is already served from `/local/jarvis-eyes-card.js?v=2` (`pi/deploy-homescreen.sh:71`). Same-origin as HA, so no CORS issue (**inferred**, not tested).
- **Cache:** HA `/local` has a 31-day cache (`README.md:93`, spec `:30`). A font URL is cached the same way: bump `?v=N` in the `@font-face` url when the file changes. The dashcast browser is long-lived, so also expect to restart or reload the tab after a font change (README says "or recreate the dashcast container").
- **Shadow DOM gotcha (web-platform behavior, from memory, not verified here):** `@font-face` declared inside a shadow root's `<style>` is ignored by Chrome. The card draws everything in a shadow root (`:187`, `STYLE` at `:107`). Register the font on the document instead: `new FontFace("Jarvis", "url(/local/fonts/x.woff2?v=1)")` then `document.fonts.add(f); f.load()`, once at module load, and use `font-family` inside the shadow CSS as normal (families registered on `document.fonts` are visible to shadow content). Test in `card/preview.html` first.
- Loading flash: until the font loads, text paints in the fallback and shifts. Start `f.load()` at module import (before the card connects) and keep a fallback stack of similar width. Because dashcast resends only changed tiles, a swap costs one repaint, not a problem.
- Size: keep one or two weights, subset to Latin, aim under 100 KB each. The 31-day cache hits only in Chrome's cache; a fresh dashcast container refetches (local LAN, fast).
- Tabular figures: the clock relies on `font-variant-numeric: tabular-nums` (`:152-153`). The chosen font must have `tnum` or the time will jiggle (small repaint, but ugly).

## 4. Structuring the card (keep it testable, files under 500 lines)

Current state: one 381-line file, `card/jarvis-eyes-card.js`, with pure helpers exported at the top (`newestMovie`, `activeCards`, `nextIndex`, `showCards`, `piSummary`, `moodFor`, `kumaSummary`) and a custom element guarded by `typeof HTMLElement === "undefined"` so node can import them (`:191`, bottom `:378`). Tests: `card/jarvis-eyes-card.test.mjs` (node assert), preview: `card/preview.html` with a fake `hass`.

Richer cards will push it past 500 lines (CSS alone is ~60). Recommended split:
```
card/jarvis-eyes-card.js      entry: element class, timers, view switching (~200 lines)
card/lib/state.js             pure helpers moved out as-is (moodFor, kumaSummary, activeCards, ...)
card/lib/style.js             export const STYLE_BASE, plus shared tokens (colors, sizes)
card/cards/clock.js           each exports { name, active(hass,cfg), html, css, fill(root,hass,cfg) }
card/cards/weather.js ...     homelab.js, tv.js, movie.js, night.js
```
- A card module owns its HTML, its CSS string and its `fill`. The entry concatenates `STYLE_BASE + cards.map(c => c.css)` into the one `<style>` and the `HTML` from `cards.map(c => c.html)`. Adding a card = one new file + one line in a list.
- Keep `_setText`-style no-op-write helpers in the shared lib: they keep dashcast silent (`jarvis-eyes-card.js:316`).
- Tests stay plain `node card/*.test.mjs`: every `card/cards/*.js` and `lib/*.js` must be import-safe in node (no top-level `document`/`window`). Only the entry touches the DOM. Add one test per card's `active()`/`fill`-input logic, and one that imports every module so a syntax error fails fast.
- **Deploy catch 1:** `pi/deploy-homescreen.sh` copies exactly one file (`:39` `cat > /config/www/jarvis-eyes-card.js`) and backs up/restores only that file (`:23`, `:27`, `:56`). A module split needs the script to copy a folder (`/config/www/jarvis-eyes/`), back it up, and restore it. That is a separate, approval-gated change.
- **Deploy catch 2 (caching):** HA serves `/local` with a 31-day cache and the dashboard resource carries `?v=N`. Relative `import "./cards/weather.js"` requests get **no** `?v`, so they stay cached for 31 days while the entry updates. Fix: static imports with a literal version, `import "./cards/weather.js?v=3"`, and a node test that scans every import in `card/` and fails unless all `?v=` literals equal one `VERSION` constant (and the deploy script's resource version). That makes the mistake unwritable per the repo's "corrections become checks" rule.
- **Alternative with no deploy change:** a tiny `card/build.mjs` that concatenates the modules into the single `jarvis-eyes-card.js` (strip `export`/`import`), so the Pi still receives one file and one `?v=`. Source stays split and tested; the artifact stays under whatever size HA likes. Trade-off: a build step (the repo is "no build step" today, `jarvis-eyes-card.js:2`) and the 500-line rule then applies to sources, not the artifact. Recommended if the user wants zero deploy-script changes; **pick one before implementing.**
- **Eyes layer:** leave `.wrap`/`svg`/mood logic and its `moodFor` in the entry untouched. Cards stay in the `.cards` layer, which is hidden by `opacity:0; pointer-events:none` and shown by `:host([view=cards])` (`:134-138`); the eyes are hidden with `visibility:hidden` and their animations paused (`:139-140`) so hidden eyes cost no frames. Any new card CSS must keep to `.cards` descendants and must not animate anything in the hidden state.

## 5. Risks

- **Timers and leaks.** Current design is sound: one `setInterval` (15 s `_tick`, `:342`), named one-shots through `_once`/`_cancel` (`:306-314`), a tracked `_later` set, and `connectedCallback` calls `disconnectedCallback` first so timers never double (`:341`). Rules for new code: every timer goes through `_once`/`_later`; every listener added in `set hass` is guarded by the `!this.shadowRoot` first-run branch (`:187-191`) or removed in `disconnectedCallback`; forecast subscription is unsubscribed there (`:349+`). Never add `requestAnimationFrame` loops or CSS `infinite` animations on cards.
- **Parked tab = frozen scripts** (`dashcast/warm.go:20, 190`). While the Echo screen is off, none of the card's timers run. On wake, `_tick` runs within 15 s; `showCards` is time-based on `Date.now()` so it self-corrects. New code must use wall-clock comparisons, not counters of ticks, or it will misbehave after a freeze.
- **3 AM reload.** `_tick` calls `location.reload()` at 03:00 HA time if the page is over an hour old (`:331`). With a 15 s tick it fires within the minute. Cost: HA's loading screen is streamed for a moment; harmless at night. Risk with new cards: anything slow to load (a big font or poster) is re-fetched each night, and a failed font fetch at 3 AM must fall back cleanly. If a future card loads heavy assets, preload with `font-display: swap` and keep sizes small.
- **Tap handling.** Taps arrive as Chrome touch events (`dashcast/serve.go:416-420`: touchstart then touchend, no move). The card listens for `pointerup` on `.cards` with `touch-action: manipulation` (`:191`, `.cards` CSS at `:134`). Rules: hit targets at least 80 px (the Echo is seen from across a room and touched with a fat finger), no hover states, no tap-and-hold, no drag/gesture handlers (drag is replayed as touchmove and also scrolls). A tap on a text field would bring up the device keyboard (`dashcast/README.md`), so do not add inputs.
- **Memory.** dashcast budgets about 150 to 250 MB per screen (README). Each added image must reuse one node and one `src` (as `.movie img` does); no per-day `Image()` objects; avoid data-URI sprites that are decoded repeatedly.
- **Whole-screen transitions.** The 0.3 s opacity crossfade between cards changes the full screen (half-size mode then sharpen). Keep transitions short, or crossfade only the card content area, or use a cut. Do not stack a second full-screen fade (e.g. background color change) on top.
- **Night view.** Night uses the same `.cards` layer at opacity .4 (`:145`); it must stay static, with no animation, so the Pi and the screen can idle (and the clock tick stays one small patch).
- **Unknowns to settle before building** (each one preview or one Pi measurement): real fps of a 15% region animation on this Pi; gradient banding on the Echo panel; which face `system-ui` resolves to in the dashcast container; whether a font declared via `document.fonts` is seen by shadow content in that Chrome (expected yes, test it); v1.6.70 dashcast changes since 1.6.68.

## Rules for the designer

**Do**
- Design for 1280x800, dark, seen from across a room: large type (the current minimum is about 30 px), high contrast.
- Keep each card static; let content change only by swapping text or an image between rotations.
- Use motion only in a small area (a pulse, a progress bar, a slide-in of one element) and let it end, or loop slowly in a region under about 15% of the screen.
- Use flat colors and few, large shapes. Soft glow on a **static** element is fine (the eyes already use one).
- Ship one or two font weights as .woff2, a Latin subset, with a similar-width fallback stack and `tabular-nums` for time.
- Make every touch target at least 80 px and tap-only; one tap = skip to next card, as today.
- Give each card an empty/missing-data state (hide the card), as the current cards do.

**Don't**
- Don't animate backgrounds, gradients, particles, aurora, or anything that covers more than about a third of the screen continuously.
- Don't animate blur, `backdrop-filter`, box-shadow, or SVG filters, and don't place glass/blur panels over moving content.
- Don't use video, GIF or Lottie.
- Don't rely on subtle gradients (JPEG banding on the Echo is untested); prefer flat steps or add a visible edge.
- Don't add hover, drag, long-press, text inputs, or scrolling.
- Don't add a second layer that changes at night; night is the same static clock, dimmed.
- Don't depend on a font loading instantly at 3 AM or after a reload: design the fallback to look acceptable.
