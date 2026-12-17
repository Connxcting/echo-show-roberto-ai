// Self-check for the pure logic in jarvis-eyes-card.js. Run: node card/jarvis-eyes-card.test.mjs
import assert from "node:assert/strict";
import { moodFor, kumaSummary } from "./jarvis-eyes-card.js";

assert.equal(moodFor("idle", false), "idle");
assert.equal(moodFor("listening", false), "listening");
assert.equal(moodFor("processing", false), "thinking");
assert.equal(moodFor("responding", false), "talking");
assert.equal(moodFor("idle", true), "sleepy");
assert.equal(moodFor("listening", true), "listening"); // waking at night still looks awake
assert.equal(moodFor("unavailable", false), "offline");
assert.equal(moodFor(undefined, false), "offline");
assert.equal(moodFor("some_future_state", false), "idle");

assert.deepEqual(kumaSummary({ states: {}, entities: {} }), { total: 0, down: [], since: [] });
assert.deepEqual(kumaSummary({}), { total: 0, down: [], since: [] });
const hass = {
  entities: {
    "sensor.vaultwarden_status": { platform: "uptime_kuma" },
    "sensor.grocy_status": { platform: "uptime_kuma" },
    "sensor.grocy_response_time": { platform: "uptime_kuma" },
    "sensor.other_status": { platform: "met" },
  },
  states: {
    "sensor.vaultwarden_status": { state: "up", attributes: { friendly_name: "Vaultwarden Status" } },
    "sensor.grocy_status": { state: "down", attributes: { friendly_name: "Grocy Status" } },
    "sensor.grocy_response_time": { state: "120", attributes: {} },
    "sensor.other_status": { state: "down", attributes: {} },
  },
};
assert.deepEqual(kumaSummary(hass), { total: 2, down: ["Grocy"], since: [""] });

console.log("all checks passed");
// missing attributes must not throw
assert.deepEqual(kumaSummary({ entities: { "sensor.x_status": { platform: "uptime_kuma" } }, states: { "sensor.x_status": { state: "down" } } }), { total: 1, down: ["sensor.x_status"], since: [""] });
console.log("attribute guards passed");
// Pi health line
const { piSummary } = await import("./jarvis-eyes-card.js");
const pi = (t, tu, c, m) => ({ states: {
  "sensor.system_monitor_processor_temperature": { state: t, attributes: { unit_of_measurement: tu } },
  "sensor.system_monitor_processor_use": { state: c, attributes: {} },
  "sensor.system_monitor_memory_usage": { state: m, attributes: {} } } });
assert.deepEqual(piSummary(pi("101.48", "°F", "12", "62.1"), {}), { text: "Pi 101° · CPU 12% · RAM 62%", hot: false });
assert.equal(piSummary(pi("160", "°F", "12", "62"), {}).hot, true);   // over 158°F (70°C)
assert.equal(piSummary(pi("71", "°C", "12", "62"), {}).hot, true);
assert.equal(piSummary(pi("50", "°C", "95", "62"), {}).hot, true);    // CPU pegged
assert.deepEqual(piSummary({ states: {} }, {}), { text: "", hot: false }); // integration missing: hide
assert.equal(piSummary(pi("unavailable", "°F", "12", "62"), {}).text, "Pi CPU 12% · RAM 62%");
console.log("pi checks passed");
// worried eyes when something is down
assert.equal(moodFor("idle", false, true), "worried");
assert.equal(moodFor("idle", true, true), "worried");      // an outage beats sleepy
assert.equal(moodFor("listening", false, true), "listening"); // talking to it still looks normal
assert.equal(moodFor("unavailable", false, true), "offline");
assert.equal(moodFor("idle", false, false), "idle");
console.log("worried checks passed");

// Idle home screen (design 2026-12-16-idle-home-screen)
const { activeCards, nextIndex, showCards, newestMovie, RESUME_MS, CARD_MS } = await import("./jarvis-eyes-card.js");
assert.equal(RESUME_MS, 30000);
assert.equal(CARD_MS, 10000);

const home = (over = {}) => ({
  entities: { "sensor.grocy_status": { platform: "uptime_kuma" } },
  states: {
    "weather.home": { state: "sunny", attributes: {} },
    "sensor.grocy_status": { state: "up", attributes: { friendly_name: "Grocy Status" } },
    "media_player.family_room_tv": { state: "on", attributes: { source: "Hulu" } },
    "sensor.jarvis_newest_movie": { state: "Sintel", attributes: { Items: [
      { Name: "Home video", Id: "h1" },
      { Name: "Sintel", Id: "abc", OfficialRating: "PG", ProductionYear: 2010 },
    ] } },
    ...over,
  },
});
const cfg = { jellyfin: "http://jellyfin.example:8096" };

// all up: no homelab card (green dot on the clock instead)
assert.deepEqual(activeCards(home(), cfg), ["clock", "weather", "tv", "movie"]);
// something down: homelab card appears
assert.deepEqual(activeCards(home({ "sensor.grocy_status": { state: "down", attributes: {} } }), cfg),
  ["clock", "weather", "homelab", "tv", "movie"]);
// Kuma integration missing: no homelab card, no error
assert.deepEqual(activeCards({ ...home(), entities: {} }, cfg), ["clock", "weather", "tv", "movie"]);
// weather missing or unavailable: skipped
assert.deepEqual(activeCards(home({ "weather.home": undefined }), cfg), ["clock", "tv", "movie"]);
assert.deepEqual(activeCards(home({ "weather.home": { state: "unavailable", attributes: {} } }), cfg), ["clock", "tv", "movie"]);
// TV off / standby / unavailable / missing: skipped
for (const st of ["off", "standby", "unavailable", "unknown"])
  assert.deepEqual(activeCards(home({ "media_player.family_room_tv": { state: st, attributes: {} } }), cfg), ["clock", "weather", "movie"]);
assert.deepEqual(activeCards(home({ "media_player.family_room_tv": undefined }), cfg), ["clock", "weather", "movie"]);
// movie: needs the jellyfin base URL in config and a rated item
assert.deepEqual(activeCards(home(), {}), ["clock", "weather", "tv"]);
assert.deepEqual(activeCards(home({ "sensor.jarvis_newest_movie": { state: "none", attributes: { Items: [{ Name: "U", Id: "u" }] } } }), cfg),
  ["clock", "weather", "tv"]);
assert.deepEqual(activeCards({}, cfg), ["clock"]); // nothing loaded yet

assert.deepEqual(newestMovie(home(), cfg), { id: "abc", name: "Sintel", rating: "PG", year: 2010, runtime: "" });
assert.equal(newestMovie(home(), {}), null);
assert.equal(newestMovie(home({ "sensor.jarvis_newest_movie": undefined }), cfg), null);
assert.equal(newestMovie(home({ "sensor.jarvis_newest_movie": { state: "Sintel", attributes: {} } }), cfg), null);
assert.equal(newestMovie(home({ "sensor.jarvis_newest_movie": { state: "x", attributes: { Items: [{ Name: "B", Id: "b", OfficialRating: "" }] } } }), cfg), null);

assert.equal(nextIndex(0, 4), 1);
assert.equal(nextIndex(3, 4), 0);
assert.equal(nextIndex(4, 3), 0); // list shrank under us
assert.equal(nextIndex(0, 0), 0);

assert.equal(showCards("idle", false, 0, 29999), "eyes");   // just finished talking
assert.equal(showCards("idle", false, 0, 30000), "cards");
assert.equal(showCards("listening", false, 0, 99999), "eyes");
assert.equal(showCards("responding", true, 0, 99999), "eyes"); // waking at night shows the eyes
assert.equal(showCards("idle", true, 0, 99999), "night");
assert.equal(showCards("unavailable", false, 0, 99999), "eyes"); // Echo offline: offline eyes as before
assert.equal(showCards(undefined, false, 0, 99999), "eyes");
console.log("home screen checks passed");

// Home screen v2 (Signal Blocks)
const { iconFor, fitSize } = await import("./jarvis-eyes-card.js");
const { ICONS, appColor } = await import("./jarvis-home.js?v=2");
for (const c of ["sunny", "clear-night", "partlycloudy", "cloudy", "rainy", "pouring", "lightning", "lightning-rainy",
  "hail", "snowy", "snowy-rainy", "fog", "windy", "windy-variant", "exceptional", undefined, "new-future-state"]) {
  const id = iconFor(c).slice(1);
  assert.ok(ICONS.includes(`id="${id}"`), `icon ${id} for ${c} is drawn`); // every HA condition has a real symbol
}
assert.equal(iconFor("rainy"), iconFor("pouring"));
assert.equal(fitSize("Hulu", 330, 1650, 140), 330);         // short app names stay huge
assert.equal(fitSize("Prime Video", 330, 1650, 140), 150);  // long ones shrink to fit
assert.equal(fitSize("A very long streaming app name", 330, 1650, 140), 140); // never below the minimum
assert.equal(fitSize("", 330, 1650, 140), 330);
const withMovie = (extra) => home({ "sensor.jarvis_newest_movie": { state: "x", attributes: { Items: [{ Name: "S", Id: "s", OfficialRating: "PG", ProductionYear: 2010, ...extra }] } } });
assert.equal(newestMovie(withMovie({ RunTimeTicks: 68400000000 }), cfg).runtime, "1h 54m");
assert.equal(newestMovie(withMovie({ RunTimeTicks: 8880000000 }), cfg).runtime, "15m");
assert.equal(newestMovie(withMovie({}), cfg).runtime, ""); // field not in the query: no runtime shown
const downAt = { ...hass, states: { ...hass.states, "sensor.grocy_status": { ...hass.states["sensor.grocy_status"], last_changed: "2026-12-17T01:31:00Z" } } };
assert.deepEqual(kumaSummary(downAt).since, ["2026-12-17T01:31:00Z"]);
assert.deepEqual(appColor("Netflix"), { bg: "#e50914", fg: "#fff" });
assert.deepEqual(appColor(" hulu "), { bg: "#1ce783", fg: "#031a0d" }); // case and spaces don't matter
assert.deepEqual(appColor("Some New App"), { bg: "#3a4a60", fg: "#fff" }); // unknown app: neutral badge
assert.deepEqual(appColor(undefined), { bg: "#3a4a60", fg: "#fff" });
console.log("home screen v2 checks passed");

// Music card: only while the Echo's Music Assistant player is playing
const { nowPlaying } = await import("./jarvis-eyes-card.js");
const ECHO = "media_player.roberto_ai";
const song = (state, a = {}) => home({ [ECHO]: { state, attributes: { media_title: "Hotel California", media_artist: "Eagles",
  media_album_name: "Hotel California", media_content_id: "pandora://track/123", entity_picture: "/api/media_player_proxy/x", ...a } } });
assert.deepEqual(nowPlaying(song("playing"), {}), { title: "Hotel California", artist: "Eagles", album: "Hotel California",
  source: "Pandora", art: "/api/media_player_proxy/x" });
assert.deepEqual(activeCards(song("playing"), cfg), ["clock", "weather", "tv", "music", "movie"]);
for (const st of ["paused", "idle", "off", "unavailable"]) {
  assert.equal(nowPlaying(song(st), {}), null, st); // paused: no card
  assert.ok(!activeCards(song(st), cfg).includes("music"), st);
}
assert.equal(nowPlaying(home(), {}), null); // no Music Assistant player at all
assert.equal(nowPlaying(song("playing", { media_title: "" }), {}), null); // nothing to show
assert.equal(nowPlaying(song("playing", { media_content_id: "tunein://station/s1" }), {}).source, "Radio");
assert.equal(nowPlaying(song("playing", { media_content_id: "radiobrowser://x" }), {}).source, "Radio");
assert.equal(nowPlaying(song("playing", { media_content_id: "weird" }), {}).source, "Music"); // unknown source
assert.equal(nowPlaying(song("playing", { entity_picture: "javascript:alert(1)" }), {}).art, ""); // only HA paths or http(s)
assert.equal(nowPlaying(song("playing"), { music: "media_player.other" }), null); // follows the configured player
console.log("music card checks passed");
