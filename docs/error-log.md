# Jarvis error log

Every time Jarvis does something wrong, it goes here: what happened, why, what fixed it, and whether
the fix is confirmed. Newest first. Older problems from setup (Dec 8 and earlier) are in the README
under "Troubleshooting log".

| # | Date | What happened | Status |
|---|------|---------------|--------|
| 10 | 2026-12-09 | "Resume my show" on Hulu picked a different profile | Fixed, needs voice test |
| 9 | 2026-12-09 | "Resume my show" / "play <show> on <app>" press guessed buttons | New, needs tuning on the TV |
| 8 | 2026-12-09 | "Go back to Hulu" stopped at the profile screen, no way to press buttons | Fixed, needs voice test |
| 7 | 2026-12-09 | "Play Netflix" -> "I don't have a way to launch Netflix" | Fixed (Hulu -> Netflix worked) |
| 6 | 2026-12-09 | A fix script wiped prompt.txt (eval copy of the prompt) | Fixed, restored from backup |
| 5 | 2026-12-09 | Jarvis couldn't say what show was playing | Can't fix (TV limit) |
| 4 | 2026-12-09 | TV said "off" while Netflix was playing | Fixed |
| 3 | 2026-12-09 | "Show Kuma" script crashed when Hermes called it | Fixed |
| 2 | 2026-12-09 | Jarvis said he "can't see anything on the network" | Fixed |
| 1 | 2026-12-09 | Jarvis didn't answer all day | Fixed (not a code bug) |

## 10. "Resume my show" on Hulu picked a different profile

- **What you saw:** back on Hulu, the right profile was highlighted, but Jarvis pressed Down and chose a
  different one.
- **Why (from HA history):** 22:27:08 Hulu opened; 22:27:21 the profile OK was pressed 12 s in, while Hulu
  was still loading, so it was lost; 22:27:36 "resume my show" pressed Down (meant for Keep Watching) on
  the profile screen, then OK. Also: Hermes's first 2 calls to open Hulu failed with an empty app name.
- **Fix (`ha-config/tv_scripts.yaml`):**
  1. Wait longer before the profile OK: Hulu 22 s, other apps 16 s (`profile_wait`).
  2. "Resume" waits until any app still opening is finished before pressing anything.
  3. Opening an app name the TV doesn't have now fails with a clear message instead of a blank source.
- **Still a limit:** if an app is slower than its wait, the OK is still lost. Then raise that app's
  number in `profile_wait`.
- **Backups:** `*.bak-2026-12-09-tv4`.
- **Confirmed?** Not yet. Test: "open Hulu", wait for the home screen, then "resume my show".

## 9. "Resume my show" and "play <show> on <app>" (button presses need tuning)

- **What it is:** two new commands. The TV can't jump to a title, so they press the remote the way you
  would. Files: `ha-config/tv_scripts.yaml` (`jarvis_tv_resume`, `jarvis_tv_find`), `tv_automations.yaml`.
  - "Resume my show [on Hulu]": opens the app if named, gets past the profile, presses `down`, `ok`.
  - "Play Stranger Things on Netflix": opens the app, presses `left`, `up` x4, `ok` to reach Search, types
    the name with the Vizio's text input, then picks the first result.
- **Known risk:** the press lists are first guesses. Each app lays its screens out differently. If a
  command lands on the wrong spot, note where it stopped and the presses that would have worked, then
  change only the lists (`resume_keys`, `search_keys`, `pick_keys`).
- **Backups:** `*.bak-2026-12-09-tv3`.
- **Confirmed?** Not yet, per app.

## 8. "Go back to Hulu" stopped at the profile screen

- **What you saw:** Hulu -> Netflix worked. "Go back to Hulu" reopened Hulu, but it sat on "Who's
  watching" and Jarvis said he had no way to control it.
- **Why:** switching apps closes the old one, so Hulu starts over at its profile screen. Jarvis didn't know
  the TV's remote buttons (`remote.family_room_tv`) were his to press.
- **Fix:**
  1. `script.jarvis_tv_open` (`ha-config/tv_scripts.yaml`) opens every app now. It remembers what was on,
     turns the TV on if needed, and 12 s later gets past the profile screen: OK on the highlighted
     (last used) profile, or a fixed profile per app (`profile_position`, counted from the left).
  2. "Never mind" / "switch back" / "go back to what was playing" reopens the previous app.
  3. Voice remote: "press up/down/left/right/OK/back [twice…]", "pause", "resume".
  4. Prompt line tells Jarvis how to open apps and press buttons himself.
- **Limit:** the Vizio can't tell Hulu "resume this episode". After the profile, the show is normally in
  Keep Watching; "press down", "press OK" gets there.
- **Backups:** `*.bak-2026-12-09-tv2` (configuration.yaml, scripts.yaml, automations.yaml,
  core.config_entries, prompt.txt).
- **Confirmed?** Not yet. Needs: "open Hulu", "never mind", "press OK".

## 7. "Play Netflix" -> "I don't have a way to launch Netflix"

- **What you saw:** Jarvis said the TV was on but he had no way to open Netflix.
- **Why:** Hermes listed all 480 Home Assistant entities, looked for one named Netflix, found none and gave
  up. On a Vizio, apps are *sources* of the TV (`media_player.select_source`), and Hermes didn't know that.
- **Fix:**
  1. A local voice command for the 10 apps ("open / play / put on Netflix [on the TV]") that switches
     the TV straight away, turning it on first if it's off. It never reaches Hermes, so it's fast.
     File: `ha-config/tv_automations.yaml`.
  2. One line in Jarvis's prompt telling Hermes how to open apps and switch HDMI inputs, for phrasings
     the local command doesn't cover.
- **Backups:** `automations.yaml.bak-2026-12-09-tv`, `core.config_entries.bak-2026-12-09-tv`,
  `prompt.txt.bak-2026-12-09-tv`.
- **Confirmed?** Not yet. Needs a voice test: "Hey Jarvis, open Netflix."

## 6. A fix script wiped prompt.txt

- **What happened:** while adding the TV line, a script I wrote opened `~/jarvis-evals/prompt.txt` for
  writing before reading it. That empties the file first.
- **Effect:** the eval copy of the prompt was empty for about a minute. Jarvis's live prompt
  (inside Home Assistant) was never touched.
- **Fix:** restored from the backup taken seconds before, fixed the script to read first, reran it.
- **Lesson:** always read the whole file before opening it for writing. Keep taking a backup first.

## 5. Jarvis can't say what show is playing

- **Why:** the Vizio only reports power, app and volume. Netflix and Hulu don't share titles with it.
- **Workaround:** cast from the phone (Cast button in the app). Then "Family Room Display" (the TV's
  Chromecast side) reports the title.

## 4. TV said "off" while Netflix was playing

- **Why:** "Family Room Display" is the Vizio's built-in Chromecast. It only sees things cast from a
  phone, so apps opened with the remote look "off".
- **Fix:** paired the TV's own Vizio connection ("Family Room TV"), which reports power and app. Cut its
  app list from about 400 to your 10 apps so Jarvis answers faster.

## 3. "Show Kuma" script crashed when Hermes called it

- **Why:** the script's 60-second default only applies in the Home Assistant UI. Called from Hermes,
  `seconds` was missing and the delay failed.
- **Fix:** `seconds | default(60)` in `ha-config/screens_scripts.yaml`.

## 2. "I can't see anything on the network"

- **Why:** true at the time. Hermes (Jarvis's brain) had no connection to Home Assistant.
- **Fix:** installed Hermes's official Home Assistant plugin with a non-admin "Jarvis" login, and told
  Jarvis in his prompt to look things up instead of saying he can't.

## 1. Jarvis didn't answer all day

- **Why:** the Echo's mic mute switch was on, and the Echo had auto-updated overnight.
- **Fix:** turned the mic back on. Quick check next time: the mic mute switch and the last wake word time
  in Home Assistant.

## How to add an entry

Tell Claude what Jarvis did wrong (his exact words if you remember them). Claude finds the cause in the
Hermes history, fixes it, and adds a row here, with "Confirmed?" left open until you test it.
