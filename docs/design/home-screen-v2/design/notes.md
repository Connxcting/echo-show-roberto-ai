# Home screen v2: design notes (2026-12-16)

Files: `direction-a.html`, `direction-b.html` (open offline, no external requests; default view is a contact sheet of all 6 cards, `?card=1..6` fills the 1280x800 page; 1 clock, 2 weather, 3 TV, 4 movie, 5 homelab down, 6 night). PNGs: `shots/a-1..6.png`, `shots/b-1..6.png`, plus `a-sheet.png`, `b-sheet.png`. Rendered with Playwright headless Chromium on this PC; the fonts in the PNGs are the PC's fallbacks (DejaVu Sans, Bahnschrift), not what the Echo will show. Poster is a plain gradient rectangle, as asked.

Both keep the existing card order and the 5 progress dots. Reduced-motion media query turns all animation off.

## Direction A: Afterglow

**Idea.** A dark ink-blue room with one big soft light per card, like Jarvis's eyes glowing behind the glass. Info sits on frosted slabs, with thin light numerals and small drawn icons. Calm, ambient, closest to a Nest Hub feel.

**Palette** (contrast against the card background):

| Role | Hex | Contrast |
|---|---|---|
| Background ink | #060a14 to #0c1424 | n/a |
| Text | #eef5fc | 16.7:1 |
| Secondary text | #b4c6da | 10.5:1 |
| Eye cyan (accent, active dot) | #3fe0ff | 11.7:1 |
| OK green | #5fe39a | 11.3:1 |
| Alert red | #ff7a85 | 7.3:1 (on #1a1220) |
| Amber (sun, night clock) | #ffc062 / #a8741f | night clock 5.2:1 on #000 |
| Idle dot | #8aa0b8 | 7.4:1 |
| Hulu badge text | #031a0d on #2fe38a | 10.8:1 |

**Fonts.** `system-ui, Roboto, "Segoe UI", "Noto Sans"`. Weights 200 (big numerals), 400, 600. Nothing to bundle; Roboto is on Android-based Echo firmware. Optional: bundle Inter or Outfit (OFL) as woff2 for a more exact look.

**Motion (revised for the Pi-streamed render: small, slow, under 15% of screen).** Static glow and gradients, nothing full-screen moves. Moving parts: green status dot pulse (opacity/scale, 20 px, about 0.1% of screen); weather icon floats 14 px (230 px icon, about 5%); TV equalizer bars (about 50x60 px, under 1%); alert ripple ring (about 225 px, 5%). Card changes are a hard cut or 300 ms fade, once per 10 s. Night card: none. No blur or backdrop-filter is animated. Peak simultaneous change per card: about 5%.

**CPU.** Low. The two 760 px glows are static gradients; the earlier drift animation was removed.

## Direction B: Signal Blocks

**Idea.** Every card owns one saturated deep colour field (teal clock, indigo-dusk weather, green TV, wine movie, red alert) with heavy condensed numerals, so you can tell the card from across the room by colour alone. A faint concentric "eye ring" repeats as the signature shape and breathes slowly. Flat and graphic, no glass.

**Palette:**

| Role | Hex | Contrast |
|---|---|---|
| Clock field | #064a57 to #042a36 | white 9.9:1, small text #c8eef4 12.2:1, PM #7df0ff 7.4:1, ok text #b9f7d4 12.5:1 |
| Weather field | #1b2160 to #3b2a73 to #7a3a58 (bottom strip darkened) | white 11.9:1, small #f0e8ff 9.7:1 |
| TV field | #0d6b3a to #073d24 | white 6.6:1, small #c9f5dc 10.3:1 |
| Movie field | #5a1822 to #2d0f2a | white 13.2:1, small #ffe3dd 14.2:1 |
| Alert field | #8e1220 + yellow/dark stripe | white 9.3:1, small #ffd5d9 7.0:1 |
| Night | #000 with #9a6a1c | 4.5:1 (large text needs 3:1) |
| Idle dots | rgba(255,255,255,.55) | not measured over gradients; the active dot is full white with a halo |

**Fonts.** Display: `"Roboto Condensed", "sans-serif-condensed", Bahnschrift, "Arial Narrow"` at 700 to 800, tabular figures. Body: `system-ui, Roboto`. Android has `sans-serif-condensed` built in; for a guaranteed look, bundle Roboto Condensed or Barlow Condensed (OFL) as woff2.

**Motion (revised for the Pi-streamed render).** Rings and poster are static now (the breathing ring and poster tilt each touched 25% or more of the screen and were removed). Moving parts: status dot blink on the clock (26 px) and TV (20 px) cards, alert triangle blink (200 px, about 4%), all opacity only, 1.8 to 3.4 s. Peak simultaneous change per card: about 4%. Hard cut or 300 ms fade between cards. Night card: none.

**CPU.** Lowest of the two: static gradients plus 1 to 3 small blinking elements.

## Notes for the merge

- Contrast numbers are computed (WCAG formula, script in the session scratchpad, not in the repo). All body text clears 4.5:1; the night clock clears 3:1 large text in both, and 4.5:1 in both.
- Night clock is amber on pure black in both, to avoid blue light in a dark room.
- Hulu badge in A is a placeholder wordmark in plain type, not the real logo. A real app logo needs a licence check; B avoids it by using type only.
- Sizes: nothing under 36 px in A (smallest text 34 px on the status pill), nothing under 38 px in B. The spec says 28 px minimum.
- The Echo does not run a browser: headless Chrome on the Pi renders it and streams JPEG tiles, so engine support is not the limit, changed screen area is. Keep each card's moving area under about 15%. Bundled woff2 is allowed, so the optional Inter/Outfit (A) and Roboto/Barlow Condensed (B) bundles are open.
