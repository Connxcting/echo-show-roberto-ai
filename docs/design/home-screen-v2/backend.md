# Home screen v2: backend data (2026-12-16)

Scope: what richer data the idle screen could show, what it costs, whether it is safe. Read-only research. No HA, Pi or
Jellyfin call was made, so anything marked "check live" is documented behaviour that nobody has tested on this server yet.
HA is 2026.12.2 (the fixed version of the critical update, https://www.home-assistant.io/blog/2026/12/11/critical-security-update-in-home-assistant-2026-12-2/).

## Security verdict first: how the poster is fetched

**Verdict: no API key reaches the browser today. Safe as built, with 3 small notes.**

- `card/jarvis-eyes-card.js:236` builds the poster URL as `<jellyfin base>/Items/<id>/Images/Primary?maxWidth=400`.
  There is no token, no `api_key=` and no header in it. The base URL comes from the card config (`jellyfin`, line 13), default empty.
- The key lives only server-side: `ha-config/home_screen_config.yaml:3-9` sends it as an `Authorization` header from HA's REST sensor
  (`!secret jellyfin_ha_auth`). The browser only receives the sensor's state and its `Items` attribute (names, ids, ratings, years).
- Why the image loads without a key: in Jellyfin's source, `GetItemImage` (`GET /Items/{itemId}/Images/{imageType}`) has no `[Authorize]`
  attribute, while 14 other methods in the same controller do (https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/ImageController.cs).
  Check live: one `curl -I <base>/Items/<id>/Images/Primary` from the Echo's network should return 200 with no header.
- Notes:
  1. Anyone on the LAN who knows an item id can fetch its image without logging in. Ids are 32-char GUIDs and images are posters, so low risk.
     The card's rating filter is the only thing keeping R posters off the screen; the image endpoint itself does not filter.
  2. If the HA dashboard is ever opened over `https://` (for example via Tailscale) while `jellyfin` is `http://...:8096`, the browser blocks
     the image as mixed content. The Echo's DashCast page should use the same scheme as the Jellyfin URL. Check live.
  3. The base URL sits in the dashboard config, visible to any HA user. That is an internal address, not a secret.
- Do not do: never put `?api_key=...` or `X-Emby-Token` into an `<img src>` for "protected" images. If Jellyfin images ever need auth,
  proxy them through HA (see Movie backdrop below), do not put the key in the page.

## Summary table

| Data | Available now? | What to add | Cost | Safety |
|------|----------------|-------------|------|--------|
| Weather: condition icon | Yes. `weather.home` state is one of 15 fixed codes | Nothing; map code to icon in the card | None | Safe |
| Weather: feels-like, wind, humidity, UV | Maybe. Attributes exist only if the weather provider supplies them | Read attributes in the card; check live which ones `weather.home` has | None (already pushed with the state) | Safe |
| Weather: hourly forecast, rain chance | Daily forecast already subscribed (card line 264). Hourly needs a second subscription | Second `weather/subscribe_forecast` with `forecast_type: "hourly"`; check `supported_features` first | Low: one more push subscription, one small list (use first 6 to 8 hours) | Safe |
| Sunrise, sunset, day/night | Yes. `sun.sun` is built in | Read `next_rising`, `next_setting`, state `above_horizon`/`below_horizon` | None | Safe |
| Moon phase | No, unless the Moon integration was added | Add the Moon integration in the UI (gives `sensor.moon`, 8 phase values) | Negligible, updates a few times a day | Safe |
| TV: app name | Yes. `source` attribute (already used, card line 224) | Nothing | None | Safe |
| TV: app icon | No. Vizio gives no icon or `entity_picture` | Ship 10 small local icons or text badges for the known apps | One-time asset work, a few KB each | Safe (local files). Do not hotlink logos from the web |
| TV: show title | No, never (Vizio reports power, app, volume only, see `docs/error-log.md` entry on the Vizio) | Nothing possible | n/a | n/a |
| Movie: poster | Yes (current) | Add `&tag=<ImageTags.Primary>` for 365-day caching | Tiny, ~400 px image per change | Safe, see verdict |
| Movie: backdrop and logo | Not yet | Image URLs from the same base; add ids/tags to the sensor (needs a small query change) | Backdrop at `maxWidth=1280` is the heaviest asset, one per 30-min refresh at most | Same as poster: anonymous image endpoint, no key in the page |
| Movie: tagline, rating, runtime, score | Rating and year yes | Add fields to `Fields=` in the query | Sensor attribute grows; keep under HA's 16 KB recorder limit (cut `Limit` from 10 to 5) | Safe |
| Homelab: uptime %, response time | Entities exist if the Kuma integration exposes them (docs list them) | Read the per-monitor sensors in the card, or add a template sensor | Push only, no polling by the card | Safe, read-only |
| Calendar | No (planned later, `ROADMAP.md` project 2) | A `calendar.*` entity plus `calendar.get_events` | Medium; needs a chosen calendar | Privacy: appointment titles on a living-room screen |
| Pi health | Yes (already on the eyes strip) | Nothing | None | Safe |

## Weather

- Source: `weather.home` (`card/jarvis-eyes-card.js:6`). The provider integration behind it is not named anywhere in the repo, so which
  attributes and which forecast types it supports is **unknown: check live** (`supported_features` bit mask on the entity).
- Condition codes for icons, exactly these 15: `clear-night, cloudy, fog, hail, lightning, lightning-rainy, partlycloudy, pouring, rainy,
  snowy, snowy-rainy, sunny, windy, windy-variant, exceptional` (https://www.home-assistant.io/integrations/weather/).
  The card's `CONDITIONS` map (line 93) only renames 7 of them. For day versus night the icon needs `sun.sun`; `clear-night` is the only
  night-specific code and `sunny` is the daytime one.
- Current attributes the weather building block can carry (a provider may omit any): `apparent_temperature` (feels-like), `humidity`,
  `wind_speed` plus `wind_speed_unit`, `wind_gust_speed`, `wind_bearing`, `uv_index`, `cloud_coverage`, `visibility`, `pressure`, `dew_point`
  (https://www.home-assistant.io/integrations/weather/). There is no precipitation-probability attribute on the current state; only
  forecast entries carry `precipitation_probability`.
- Forecast fields per entry: `datetime, condition, temperature, templow, apparent_temperature, precipitation, precipitation_probability,
  wind_speed, wind_gust_speed, wind_bearing, humidity, cloud_coverage, uv_index, is_daytime` (twice_daily only)
  (https://www.home-assistant.io/actions/weather.get_forecasts/).
- Hourly forecast: `weather.get_forecasts` with `type: hourly` is an action that returns data and cannot be called from the card without a
  service call plus response. The card already uses the websocket `weather/subscribe_forecast` message with `forecast_type: "daily"`
  (line 264); the same message with `"hourly"` gives pushed updates with no polling. Daily and hourly each need their own subscription.
- Cost: nothing extra for current attributes. Hourly adds one subscription and a list of up to ~48 to 168 entries, so slice to the next 6 to 8 hours.
- Safety: no secret involved. Provider API keys, if any, stay in HA.

## Clock extras: sun and moon

- `sun.sun` is built into HA. Attributes `next_rising`, `next_setting`, `next_dawn`, `next_dusk`, `next_noon`, `next_midnight` (UTC),
  `elevation`, `azimuth` (https://www.home-assistant.io/integrations/sun/, via Context7 doc source `_integrations/sun.markdown`).
  State is `above_horizon` or `below_horizon`, which is enough to switch the day or night theme.
  Convert the UTC times with the HA time zone the card already reads (`hass.config.time_zone`, line 245).
- Caveat: `next_rising` after sunrise points to tomorrow, so "today's sunrise" needs a rule: show next_rising if the sun is below the horizon,
  otherwise show next_setting.
- Moon: the Moon integration provides one `sensor.moon` with 8 states: `new_moon, waxing_crescent, first_quarter, waxing_gibbous, full_moon,
  waning_gibbous, last_quarter, waning_crescent` (https://www.home-assistant.io/integrations/moon/). Not known to be installed here: check live
  whether `sensor.moon` exists; adding it is a UI step with no secrets. Without it, the card would need its own phase math (about 5 lines of
  code, no dependency) which is less trustworthy than the integration.
- Cost: none for sun (already in HA), negligible for moon.

## TV card

- Source: `media_player.family_room_tv` (Vizio). The state is `on` or `off`. The app name is the entity's `source` attribute, set to the app name
  when an app input is active, otherwise the input name such as HDMI (https://github.com/home-assistant/core/blob/dev/homeassistant/components/vizio/media_player.py,
  `source` property). The card already reads this (line 224).
- `app_id` is only filled for an app Vizio does not recognise, as a dict (`UNKNOWN_APP`), so it is not an icon key. No `entity_picture`,
  `media_title`, `media_artist` or app icon is set by the integration; a Vizio never reports show titles
  (matches `docs/error-log.md`: "the Vizio only reports power, app and volume").
- Icons: the TV's fixed 10-app list lives in `ha-config/tv_scripts.yaml:71-74`. Cheapest option is 10 small local SVG or PNG files named by
  app, served from `/local/` with the card, with a text fallback for unknown names. Do not load logos from the web (privacy, offline Echo, 31-day cache).
- Possible small extras: `volume_level`, `is_volume_muted`, `sound_mode`, `source_list`, all pushed with the state.
- Cost: none. Safety: nothing sensitive, but note a TV card on a living-room screen reveals what the family is watching (app only).

## Movie card (Jellyfin)

- Current data path: `ha-config/home_screen_config.yaml` REST sensor `sensor.jarvis_newest_movie`, 30-min `scan_interval`, 10 s timeout, query
  `NEWEST_MOVIE_QUERY` in `ha-config/test_home_screen.py:16` (`Limit=10`, `MaxOfficialRating=PG-13`, `Fields=OfficialRating,ProductionYear`).
  The HA Jellyfin integration only exposes a media source and client players, so it cannot give "newest movie"
  (https://www.home-assistant.io/integrations/jellyfin/).
- Image endpoint: `GET /Items/{itemId}/Images/{imageType}` with query `maxWidth, maxHeight, width, height, quality, fillWidth, fillHeight, tag,
  format, blur, imageIndex` (Jellyfin `ImageController.cs`, link above). Image types of interest: `Primary` (poster), `Backdrop` (use
  `imageIndex=0`), `Logo`, `Thumb`. A missing image returns 404, so the card must hide `<img>` on error.
- Caching: if `tag` is present the server sets a 365-day cache; without it, no long cache (`cacheDuration` code in `GetImageInternal`). The
  `tag` value is the item's image tag from `ImageTags.Primary` or `BackdropImageTags[0]`. To get tags the query response has to keep them;
  ImageTags and BackdropImageTags are part of the standard item output per Jellyfin's API, check live on the first call.
- Format: the server returns WebP when the browser's `Accept` header says it can, else JPG or PNG. Use `format=webp` only if the Echo's
  Chromium supports it (frontend agent's call).
- Sizes for a 1280x800 screen: poster `maxWidth=400` is fine (current). Backdrop full-bleed: `maxWidth=1280` (a JPG of roughly 100 to 300 KB; estimate,
  not measured). Logo: `maxWidth=600`. Set `quality=80` to cut size; default is 100 (`Quality = quality ?? 100` in the source).
- Cost on the Pi: Jellyfin resizes on first request and caches the result; the Echo loads each image once per movie change (30-min sensor refresh),
  so this is a handful of requests per day. The REST sensor itself is one small request every 30 minutes.
- Attribute size: more fields times 10 items can pass HA's 16 KB state-attribute limit for the recorder (it skips storing, the live state still works).
  Reduce `Limit` to 5 if adding `Overview`, `Taglines`, `CommunityRating`, `RunTimeTicks`.
- A key-free alternative for authenticated images: an HA `rest_command` or custom proxy view would add the key server-side. Not needed while the
  image endpoint is anonymous, and a proxy adds code to maintain.

## Homelab card (Uptime Kuma)

- HA's Uptime Kuma integration exposes, per monitor: **Status** (`up, down, pending, maintenance`), **Response time** (ms), **Uptime ratio**
  for 1, 30 and 365 days (percent), **Response time average** for 1, 30, 365 days, certificate expiry (days), monitor type, hostname, port, URL,
  tags (https://www.home-assistant.io/integrations/uptime_kuma/). Which of these are enabled by default on this install: check live (some
  diagnostic-type sensors are disabled by default).
- Already used: the card reads every entity with `platform === "uptime_kuma"` and id ending `_status` (`kumaSummary`, line 77), plus a template
  sensor `sensor.kuma_down_count` with attributes `names` and `total` (`ha-config/homelab_config.yaml:12-26`).
- To show uptime % or response time, read the matching per-monitor sensors from `hass.states` in the same loop (match on entity registry
  `platform` and the id suffix). No new config. Treat `pending` and `maintenance` like a warning, not like down (the card only counts `down`).
- Cost: states are pushed over the existing websocket; the integration's own polling interval is HA's, not the card's. Nothing for the Pi to add.
- Safety: the integration's monitored hostname, port and URL sensors reveal internal addresses; do not render those on the idle screen.

## Other cheap items

- Calendar: not available; `ROADMAP.md:39` plans it later. When added, `calendar.get_events` is a response action and not subscribable from
  the card, so a template sensor that holds the next event title and time is the simpler feed. Privacy: titles are visible from across the room.
- Date and holidays, next alarm/timer: need setup first (spec says "later, not v1").
- Network and Pi: `sensor.system_monitor_*` already feed the strip.
- Person presence, battery levels: not configured in this repo; do not assume.

## Risks and things not checked

- Live behaviour of all "check live" items was not tested, by rule (no HA or Pi calls). Biggest unknown: which weather provider backs
  `weather.home`, because it decides feels-like, wind, hourly and rain-chance availability.
- The HA REST sensor's `Items` attribute and Jellyfin ids are visible to every logged-in HA user and to the Echo's browser; they contain titles
  and ids only.
- Pi memory: none of these items run code on the Pi except the Jellyfin image resize on first fetch.
