# Jarvis error log

Every time Jarvis does something wrong, it goes here: what happened, why, what fixed it, and whether
the fix is confirmed. Newest first. Older problems from setup (Dec 8 and earlier) are in the README
under "Troubleshooting log".

## Rules learned the hard way (read before changing Jarvis)

1. **Every script Hermes calls returns in a few seconds.** Hermes's HA tool gives up after 15 s
   (`plugins/homeassistant/tools.py`, `_api_json(..., 15, ...)`) and then retries. Check the input,
   then start the slow part as a `*_run` / `*_return` script with `script.turn_on`. Enforced by
   `ha-config/test_ha_config.py` (`pytest ha-config/`). (#11, #12)
2. **Guards go in code, not in the prompt.** Jarvis can only touch what `HASS_ENTITY_ALLOWLIST` in
   the Pi's `~/.hermes/.env` lists. A new script or device for Jarvis must be added there, or Hermes
   refuses it with "not in HASS_ENTITY_ALLOWLIST". (#12)
3. **Hermes stops itself after repeated failures:** `tool_loop_guardrails.hard_stop_after` in
   `~/.hermes/config.yaml` is 2 identical failures / 3 failures of one tool (was 5 / 8). (#12)
4. **Test Hermes the way voice uses it:** `hermes -t homeassistant,no_mcp -z "<house section> He says: ..."`.
   Plain `hermes -z` has browser and terminal tools and no Jarvis prompt, so it tests the wrong thing.
5. **A script that stops a service starts it again, even when a later step fails.** Use an EXIT trap
   that restores the backups and runs `docker start`. Enforced for the home screen deploy by
   `pi/test-deploy-homescreen.sh`. (#13)

| # | Date | What happened | Status |
|---|------|---------------|--------|
| 14 | 2026-12-16 | Linking Music Assistant to HA ended on a 404 page | Fixed by hand, confirmed (music played) |
| 13 | 2026-12-16 | Codex: home screen deploy could leave HA stopped if the dashboard step failed | Fixed, self-check passes |
| 12 | 2026-12-15 | Panel review: TV scripts could cause the same loop; Jarvis could touch any device | Fixed, needs voice test |
| 11 | 2026-12-15 | "Pull up Uptime Kuma" -> Jarvis looped 9 min, then turned on the TV by itself | Fixed, needs voice test |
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

## 14. Linking Music Assistant to Home Assistant ended on a 404 (2026-12-16)

**What happened:** Adding the Music Assistant integration in HA, the login first said "provider_id required"
(the "Sign in with Home Assistant" button was used, and MA has no such login set up). After a normal
username/password login, the browser landed on `http://<pi>:8095/auth/external/callback?...`: 404.

**Why:** MA sent the browser back to its own port. `/auth/external/callback` is Home Assistant's OAuth
return page, on port 8123.

**Fix:** in the address bar, change `:8095` to `:8123` and press Enter. HA finished the setup;
`media_player.roberto_ai` (the Echo) appeared and a radio station played on it.

**Rule:** that callback address holds a login key: don't paste it into chats or notes.

**Confirmed?** Yes, 2026-12-16 (Jonathan: "it works!"; MA log: queue stream started on Roberto AI via Sendspin).

## 13. Home screen deploy could leave HA off (2026-12-16)

**What:** Codex review of `pi/deploy-homescreen.sh`. The script stops HA, edits two dashboard files,
then starts HA. With `set -e`, a failure in the edit step would end the script with HA still stopped.
It did not happen: the real deploy finished and HA came back.

**Fix:** an EXIT trap. If the script fails while HA is stopped, it copies all five
`*.bak-2026-12-16-homescreen` files back and runs `docker start homeassistant`.

**Check:** `bash pi/test-deploy-homescreen.sh` runs the script with a fake docker. It passes on the
fixed script and fails on the old one ("storage failure still starts HA").

## 12. Panel review of the #11 fix (6 AIs, 2026-12-15)

Full answers: `docs/reviews/2026-12-15-panel-jarvis.md` (Gemini was overloaded, 6 of 7 answered).

**Real problems, fixed:**

| Panel point | Who | Fix |
|-------------|-----|-----|
| `jarvis_tv_open` / `_resume` / `_find` take 16-50 s, so the #11 loop can happen on "open Netflix" | all 6 | Each is now a fast front script (checks input) that starts `jarvis_tv_open_run` / `_resume_run` / `_find_run` with `script.turn_on` |
| The "stop after two failures" rule was prompt text only | all 6 | Hermes hard stop lowered to 2 identical / 3 same-tool failures (`config.yaml`) |
| Jarvis could call any device: the Echo's SSH, camera and mic switches, the cast side of the TV, any script | all 6 | `HASS_ENTITY_ALLOWLIST`: the 4 Jarvis scripts, `media_player.family_room_tv`, `remote.family_room_tv`, `sensor.*`, `binary_sensor.*`, `weather.*` |
| Resume could press keys into the wrong app if the open failed or was cut short | Llama, DeepSeek, Qwen, Hermes | `jarvis_tv_resume_run` stops if the TV isn't on the app; `jarvis_tv_find_run` stops before typing if it isn't |
| A lowercase "kuma" from Hermes may not match dashcast's page "Kuma" (Kimi had the direction backwards) | Kimi | `jarvis_show` maps any spelling to the name in `DASHCAST_PAGES` |
| `jarvis_show` with no page showed a blank screen | Kimi | Stops with a clear error |
| `remember` field said "false when going back", but go-back passes true | Hermes, Qwen, Llama, Kimi | Kept the behavior (two "never mind"s flip between the last two apps, like a remote's Last button) and fixed the description |
| The unknown-app check used the TV's source list, which can be empty while the TV is off | (found while fixing) | Checks the fixed app list too |

**Checked and NOT bugs (don't re-flag):**

- "press down" sends "downok" (Hermes): Jinja's `for ... else` runs `else` only when the filtered loop
  is empty, so "press down" sends `down`.
- "on max" never matches because of the leading space in `" max"` (Hermes): "resume my show on max"
  contains " max".
- `jarvis_tv_resume` waits on itself (DeepSeek): it waited on `jarvis_tv_open`, a different script.
- "Putting . on" / empty page from the voice automations (Hermes, Kimi): every word the sentence
  triggers accept maps to an app or page, so the name is never empty.
- `' play'` matches "display" (DeepSeek): the remote-keys trigger only accepts its fixed sentences.
- "Use Settings -> People -> Permissions to restrict the Jarvis user" (Qwen, Llama): Home Assistant has
  only two levels, administrator and non-administrator, with no per-user service permissions
  (https://www.home-assistant.io/docs/configuration/user-configuration/, checked 2026-12-15). The
  allowlist lives in Hermes instead.
- Fixed delays and guessed profile keys (all): known, tracked in #9 and #10. The Vizio API can't report
  the profile screen, so there is no state to wait on.

**Test (2026-12-15, through Jarvis's HA tools only):** "Yeah, pull up uh uptime Kuma": one call,
success. "Is the SSH switch on?": Jarvis can't see it. A direct call to a non-allowlisted script:
"Refused by operator config ... not in HASS_ENTITY_ALLOWLIST". "Open FooFlix": refused. `pytest
ha-config/`: 3 passed; on the old TV scripts it fails with "jarvis_tv_open has a delay step".

**Still open:**
- Voice test of "open Hulu", "resume my show" and "never mind" (I didn't turn on the TV at night).
- "Is the SSH switch on?" got "No." before "I can't see it". Hidden is not off; the answer should
  start with "I can't see that".
- Asked to put the dashboard on the Family Room Display, Jarvis put Homelab on the Echo instead. No
  TV was touched, but it should ask, not swap screens.

Backups (`*.bak-2026-12-15-panel`): HA `scripts.yaml`, `core.config_entries`; Pi `~/.hermes/config.yaml`,
`~/.hermes/.env`, `~/jarvis-evals/prompt.txt`.

## 11. "Pull up Uptime Kuma" -> Jarvis turned on the TV by itself

- **What you saw:** Home Assistant showed up on the Family Room TV without anyone asking.
- **Why (from Hermes history, session api-e56c7a874761ef73):** 15:07 "Yeah, pull up uh uptime Kuma." The
  "uh" missed the local sentence trigger, so Hermes handled it and called `script.jarvis_show`. That
  script waited 60 s before going back to the eyes, and Hermes's HA tool waits for a script to finish, so
  the call timed out with a blank error even though Kuma was on the Echo. Hermes retried about 8 times
  (15:14-15:17), then improvised: 15:16 `media_player.turn_on` on Family Room Display (the TV's cast side,
  which worked) and `cast.show_lovelace_view` (blocked, 401, the Jarvis user isn't admin).
- **Fix:**
  1. `jarvis_show` now hands the wait to a new script, `jarvis_show_return` (restart mode), with
     `script.turn_on`, so it returns in about 1 s whoever calls it (`ha-config/screens_scripts.yaml`).
  2. Prompt rule in the HA subentry and `~/jarvis-evals/prompt.txt`: your screen is the Echo, never the TV;
     only touch the device he asked about; after two failed tool calls, stop and say what failed.
  3. Restarted the Hermes gateway to end the running turn.
  Backups: `scripts.yaml.bak-2026-12-15-noroam`, `core.config_entries.bak-2026-12-15-noroam`,
  `prompt.txt.bak-2026-12-15-noroam`.
- **Test:** the same sentence sent to Hermes with only its HA tools: one `jarvis_show` call, success,
  7 s total, TV not touched.
- **Confirmed?** Open until he says "pull up uptime Kuma" by voice.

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
