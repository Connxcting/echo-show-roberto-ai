# Echo Show 8 to a local voice assistant

I had an Echo Show 8 (2nd gen, 2021) sitting in a drawer. I unlocked it, replaced Fire OS with [TECHO5](https://github.com/HuskerMinion/techo5-athena) (64-bit Linux), and connected it to Home Assistant running on a Raspberry Pi 5. It now answers to a wake word, turns speech into text on the Pi, and talks back. Alexa and the Amazon cloud are gone.

The idea came from a Costa Creates short, "I Replaced Alexa on My Echo Show 5 With My Own AI". My device is a different model, so the path here is different from his.

This is a record of what I did, not a tool. All the hard work belongs to the projects linked below.

## Hardware and versions

| Item | Value |
|---|---|
| Device | Echo Show 8, 2nd gen (2021), label A8H3N2, codename `athena`, MediaTek MT8183 |
| Fire OS before the unlock | 7575.1 (PS75751/7809), build 36811211140 |
| Screen panel | ILI9881C with BOE glass |
| Unlock | saiyaku-athena v1.1.1, TWRP 3.7.0_9-0 |
| OS now | TECHO5 v1.6.68 |
| Server | Raspberry Pi 5 (8 GB), Docker |
| Speech to text | `rhasspy/wyoming-whisper` |
| Text to speech | `rhasspy/wyoming-piper`, voice `en_US-hfc_male-medium` |
| Screen | custom Lovelace card streamed by TECHO5 dashcast |
| Monitoring | Uptime Kuma 2, read through Home Assistant's Uptime Kuma integration |

## How it fits together

```
Echo (TECHO5)                     Raspberry Pi 5
 wake word, mics, speaker  --->  Home Assistant  --->  Whisper (speech to text)
 screen, camera            <---        |         --->  Piper (text to speech)
       ^                               +-------->  Hermes Agent (conversation)
       |                               +<--------  Uptime Kuma, System Monitor
       +---- dashcast (headless Chrome) <--- Jarvis Eyes dashboard
                                       +---ssh (one forced command)---> docker restart
```

The Echo shows up in Home Assistant as an ESPHome device on port 6053. Whisper and Piper connect through the Wyoming Protocol integration at `127.0.0.1`, since they run on the same Pi as Home Assistant.

## Steps

1. **Check the model and firmware.** The label under the device must say A8H3N2. The firmware must be on the [supported list](https://ftvdb.com/echo/firmware/com.amazon.athena.android.os/). Turn Wi-Fi off on the Echo right away so Amazon can't update it before the unlock.
2. **Unlock it.** Follow the [XDA athena thread](https://xdaforums.com/t/unlock-root-twrp-unbrick-amazon-echo-show-8-2nd-gen-2021-athena.4804958/). I ran it on Windows (Python, MediaTek USB driver, Google USB driver), not WSL, because the exploit is timing-sensitive over USB. Run `meta-step.bat`, plug in USB first, then power. Success ends with `Party time!` and `Rebooting to recovery`. In TWRP I chose "Keep Read Only".
3. **Start Home Assistant** on the Pi with `network_mode: host` (see [docker-compose.yml](docker-compose.yml)). Without host networking it can't discover the Echo.
4. **Install TECHO5** from TWRP, following the [athena install guide](https://github.com/HuskerMinion/techo5/blob/main/docs/install-athena.md). Do a dry run first:
   ```
   py tools\install-athena.py --dry-run --adb <path to adb.exe>
   py tools\install-athena.py --name "Roberto AI" --let-home-assistant-add --adb <path to adb.exe>
   ```
   The real run backs up every partition, then asks you to type `ERASE`. Keep that backup. It's the way back to Fire OS.
5. **Add the Echo in Home Assistant.** It appears under Settings, Devices & services, ESPHome.
6. **Add Whisper and Piper**, then connect each with the Wyoming Protocol integration (host `127.0.0.1`, ports 10300 and 10200). In Settings, Voice assistants, set them as the speech-to-text and text-to-speech engines.
7. **Test.** Say the wake word, then "what time is it".

## Notes

- Firmware 7809 isn't in TECHO5's tested list (7080 and 7082 are). The installer read my unit's speaker tuning and it matched the known 7080 table B, so the install went through without changes.
- Home Assistant showed a "Bluetooth adapter requires additional permissions" repair. That's the Pi's own Bluetooth and has nothing to do with the Echo. I ignored it.
- With no speech-to-text or text-to-speech engine set, the Echo hears the wake word and nothing else happens. That's the first thing to check if it stays silent.
- Never flash `lk`, the preloader or `tee1` by hand. That's where the unlock lives, and writing them bricks the device.

## The brain

Plain Home Assistant only understands fixed commands like "what time is it". For open questions I connected [Hermes Agent](https://github.com/NousResearch/hermes-agent), which already runs on the same Pi:

1. Hermes has a built-in OpenAI-style API server. I turned it on with `API_SERVER_KEY`, `API_SERVER_HOST=127.0.0.1` and `API_SERVER_PORT=8642` in `~/.hermes/.env`, then restarted the gateway. A test question came back in about 3.6 seconds.
2. In Home Assistant 2026.12, HACS no longer installs (it was replaced by **Settings > Marketplace**). From the Marketplace I installed [Extended OpenAI Conversation](https://github.com/jekalmin/extended_openai_conversation).
3. Its settings: base URL `http://127.0.0.1:8642/v1` (the default points at OpenAI and gives "invalid authentication"), model `hermes-agent`, Use tools off, max tokens 250.
4. In Voice assistants, the conversation agent is Extended OpenAI Conversation with "Prefer handling commands locally" on, so lights and timers stay instant and only questions go to Hermes.

The assistant is called Jarvis and wakes on "Hey Jarvis", one of the wake words TECHO5 ships. Its prompt sets a personality (a foul-mouthed best friend, English only) and a few rules for speech: answer first, one or two sentences, no lists or links, numbers said the way a person says them, and no made-up live facts. The eval harness in [evals/](evals/) checks those rules against 30 questions; the first baseline scored 27 of 30.

## The screen: Jarvis's eyes

The Echo shows two animated eyes all the time instead of a clock. They come from a custom Home Assistant card, [card/jarvis-eyes-card.js](card/jarvis-eyes-card.js), plain JavaScript with no build step. The card reads the voice satellite's state from Home Assistant and changes with it:

| Satellite state | Eyes |
|---|---|
| idle | cyan, blink every few seconds, glance around now and then |
| listening | bigger and brighter |
| processing | amber, narrowed, darting side to side |
| responding | green, pulsing while Jarvis talks |
| a Kuma monitor is down | red and narrowed |
| night hours | dim, almost closed |
| Echo offline | gray slits |

A strip under the eyes shows the time, the weather, Uptime Kuma ("All 14 up" or "1 down: Grocy") and the Pi's temperature, CPU and memory. The eye art is my own; the idea came from the Chives build.

The Echo can't run Home Assistant's frontend, so [dashcast](https://github.com/HuskerMinion/techo5/tree/main/dashcast) runs a headless Chrome on the Pi, opens the dashboard at 1280x800 and sends the Echo only the parts of the picture that change. The eyes hold still most of the time to keep that traffic low. dashcast signs in as a Home Assistant user without admin rights, and its port is bound to the Pi's LAN address only.

Setup notes:

- The Echo's "Dashboard to show" list stays at "Automatic" until the device has its own Home Assistant token. Set the page with the `esphome.<node>_dashboard_path` action instead (`jarvis-eyes/eyes`).
- Set Turn screen to "Cue light". Any other turn screen covers the eyes while Jarvis is listening and talking.
- Home Assistant serves `/local/` files with a 31-day cache. After changing the card, bump the `?v=` on the dashboard resource or recreate the dashcast container.
- Run `node card/jarvis-eyes-card.test.mjs` for the self-check, and open `card/preview.html?mood=thinking` in a browser to see a mood without the Echo.

## Homelab voice control

Alexa can't see my server. Jarvis can:

- "Hey Jarvis, is everything up?" Home Assistant answers by itself, without the LLM: "All 14 services are up. The Pi is at 95 degrees."
- "Hey Jarvis, restart Grocy." Jarvis answers "Restart Grocy? Say confirm restart within 30 seconds." Only "confirm restart" inside that window restarts it.
- When a monitor goes down, the eyes turn red and Jarvis says "Heads up, Grocy just went down", then says when it's back. At night only the eyes change.

The Home Assistant side is in [ha-config/](ha-config/): a template sensor that counts down monitors, a helper that holds the pending restart, and four automations.

Restarting a container needs Docker, and handing Home Assistant the Docker socket would give it root on the Pi. Instead, Home Assistant has one SSH key, and the Pi's `authorized_keys` ties that key to a single forced command, [pi/jarvis-restart.sh](pi/jarvis-restart.sh), from 127.0.0.1 only, with no terminal and no forwarding. The script restarts a container only if its name is on an allowlist. Home Assistant and Pi-hole are left off the list on purpose. Asking that key for `id` or a shell gets "not allowed". `pi/test-jarvis-restart.sh` checks the allowlist with a fake `docker`.

## Troubleshooting log

**Jarvis hears me but doesn't answer (2026-12-09).** I checked each stage on the Pi. Whisper had the words ("Something's wrong."). Hermes answered in about 2 seconds. Home Assistant wrote the spoken reply into its `tts` folder, and the Echo's "last reply" sensor held the text. So everything up to the Echo worked. The Echo's own entities showed the cause: the microphone mute switch was on, and the volume was at 5. Unmuting and turning the volume up fixed it. A stack trace from Extended OpenAI Conversation in the log looked like the culprit, but it was only a deprecation warning.

**Uptime Kuma in Home Assistant needs an API key.** Kuma 2 answers `/metrics` with 401 without one. Once any API key exists, Kuma turns API-key auth on, and the old basic-auth login stops working on `/metrics`.

## Next

- Five AI engineering projects on top of Jarvis, in order: see [ROADMAP.md](ROADMAP.md). The rename and the eval harness are done.

## Credits

- Unlock: saiyaku-athena and kaeru by R0rt1z2, with bengris32 and FieryFlames
- TECHO5, dashcast and wakesmith: HuskerMinion
- Uptime Kuma: Louis Lam
- Hermes Agent: Nous Research
- Extended OpenAI Conversation: jekalmin
- Firmware list: FTVDB
- Voice: Home Assistant, Wyoming, faster-whisper and Piper by the Open Home Foundation and Rhasspy projects

Unlocking can brick the device. Follow the original guides, not this summary.
