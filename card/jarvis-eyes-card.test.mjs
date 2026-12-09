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

assert.deepEqual(kumaSummary({ states: {}, entities: {} }), { total: 0, down: [] });
assert.deepEqual(kumaSummary({}), { total: 0, down: [] });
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
assert.deepEqual(kumaSummary(hass), { total: 2, down: ["Grocy"] });

console.log("all checks passed");
// missing attributes must not throw
assert.deepEqual(kumaSummary({ entities: { "sensor.x_status": { platform: "uptime_kuma" } }, states: { "sensor.x_status": { state: "down" } } }), { total: 1, down: ["sensor.x_status"] });
console.log("attribute guards passed");
