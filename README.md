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
| Text to speech | `rhasspy/wyoming-piper`, voice `en_US-lessac-medium` |

## How it fits together

```
Echo (TECHO5)                     Raspberry Pi 5
 wake word, mics, speaker  --->  Home Assistant  --->  Whisper (speech to text)
 screen, camera            <---        |         --->  Piper (text to speech)
                                       +-------->  Hermes Agent (conversation)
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

The assistant's name is Roberto. Its prompt sets a personality and a few rules for speech: answer first, one or two sentences, no lists or links, numbers said the way a person says them, and no made-up live facts.

## Next

- Renaming the assistant to Jarvis (built-in "Hey Jarvis" wake word) and five AI engineering projects on top of it: see [ROADMAP.md](ROADMAP.md)

## Credits

- Unlock: saiyaku-athena and kaeru by R0rt1z2, with bengris32 and FieryFlames
- TECHO5 and wakesmith: HuskerMinion
- Hermes Agent: Nous Research
- Extended OpenAI Conversation: jekalmin
- Firmware list: FTVDB
- Voice: Home Assistant, Wyoming, faster-whisper and Piper by the Open Home Foundation and Rhasspy projects

Unlocking can brick the device. Follow the original guides, not this summary.
