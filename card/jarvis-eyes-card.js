// Jarvis eyes: a Lovelace card that draws two animated eyes reacting to the voice satellite,
// with a strip of time, weather and Uptime Kuma status underneath. No dependencies, no build step.

const DEFAULTS = {
  satellite: "assist_satellite.living_room_roberto_ai_assist_satellite",
  weather: "weather.home",
  night: "switch.living_room_roberto_ai_night_mode",
  pi_temp: "sensor.system_monitor_processor_temperature",
  pi_cpu: "sensor.system_monitor_processor_use",
  pi_mem: "sensor.system_monitor_memory_usage",
  tv: "media_player.family_room_tv",
  movie: "sensor.jarvis_newest_movie",
  jellyfin: "", // base URL for posters; set in the dashboard config, never in this repo
};

// Idle home screen (docs/superpowers/specs/2026-12-16-idle-home-screen-design.md)
export const RESUME_MS = 30000; // cards come back this long after Jarvis goes idle
export const CARD_MS = 10000;
const GONE = ["unavailable", "unknown"];
const TV_OFF = ["off", "standby", ...GONE];

export function newestMovie(hass, cfg) {
  const c = { ...DEFAULTS, ...(cfg || {}) };
  const st = ((hass && hass.states) || {})[c.movie];
  const items = st && st.attributes && st.attributes.Items;
  if (!c.jellyfin || !Array.isArray(items)) return null;
  const m = items.find((i) => i && i.Id && i.OfficialRating); // unrated = unknown content: skip
  return m ? { id: m.Id, name: m.Name, rating: m.OfficialRating, year: m.ProductionYear } : null;
}

export function activeCards(hass, cfg) {
  const c = { ...DEFAULTS, ...(cfg || {}) };
  const s = (hass && hass.states) || {};
  const on = (st, off) => st && !off.includes(st.state);
  const cards = ["clock"];
  if (on(s[c.weather], GONE)) cards.push("weather");
  if (kumaSummary(hass).down.length) cards.push("homelab"); // all up = green dot on the clock
  if (on(s[c.tv], TV_OFF)) cards.push("tv");
  if (newestMovie(hass, c)) cards.push("movie");
  return cards;
}

export const nextIndex = (i, n) => (n > 0 && i + 1 < n ? i + 1 : 0);

export function showCards(satState, night, idleSinceMs, nowMs) {
  if (satState !== "idle") return "eyes"; // busy, offline or unknown
  if (night) return "night";
  return nowMs - idleSinceMs >= RESUME_MS ? "cards" : "eyes";
}

const num = (st) => (st && st.state !== "" && !isNaN(Number(st.state)) ? Number(st.state) : undefined);

export function piSummary(hass, cfg) {
  const c = { ...DEFAULTS, ...(cfg || {}) };
  const s = (hass && hass.states) || {};
  const t = num(s[c.pi_temp]), cpu = num(s[c.pi_cpu]), mem = num(s[c.pi_mem]);
  const parts = [];
  if (t !== undefined) parts.push(`${Math.round(t)}°`);
  if (cpu !== undefined) parts.push(`CPU ${Math.round(cpu)}%`);
  if (mem !== undefined) parts.push(`RAM ${Math.round(mem)}%`);
  if (!parts.length) return { text: "", hot: false };
  const unit = ((s[c.pi_temp] || {}).attributes || {}).unit_of_measurement;
  const hotTemp = unit === "°F" ? 158 : 70; // Pi 5 starts throttling near 80°C; warn at 70°C
  const hot = (t !== undefined && t > hotTemp) || cpu > 90 || mem > 90;
  return { text: `Pi ${parts.join(" · ")}`, hot };
}

const MOODS = { idle: "idle", listening: "listening", processing: "thinking", responding: "talking" };

export function moodFor(satState, night, alert = false) {
  if (satState === undefined || satState === "unavailable" || satState === "unknown") return "offline";
  const mood = MOODS[satState] || "idle"; // unknown future states look idle
  if (mood !== "idle") return mood;
  return alert ? "worried" : night ? "sleepy" : "idle";
}

export function kumaSummary(hass) {
  const entities = (hass && hass.entities) || {};
  const states = (hass && hass.states) || {};
  const down = [];
  let total = 0;
  for (const [id, reg] of Object.entries(entities)) {
    if (reg.platform !== "uptime_kuma" || !id.endsWith("_status") || !states[id]) continue;
    total++;
    if (states[id].state === "down") {
      const friendly = (states[id].attributes || {}).friendly_name;
      down.push(friendly ? friendly.replace(/\s*status$/i, "") : id);
    }
  }
  return { total, down };
}

const CONDITIONS = { partlycloudy: "Partly cloudy", "clear-night": "Clear", lightning: "Storms",
  "lightning-rainy": "Storms", "snowy-rainy": "Sleet", windy: "Windy", "windy-variant": "Windy",
  exceptional: "Alert" };

function weatherText(st) {
  if (!st || st.state === "unavailable") return "";
  const a = st.attributes || {};
  const t = a.temperature;
  const cond = CONDITIONS[st.state] || st.state.charAt(0).toUpperCase() + st.state.slice(1);
  return t === undefined ? cond : `${Math.round(t)}${a.temperature_unit || "°"}  ${cond}`;
}

const STYLE = `
:host { display:block; height:100vh; background:#05070b; color:#8fa3b8; overflow:hidden;
  font-family: system-ui, sans-serif; --eye:#3fe0ff; --glow:18px; --open:1; --s:1; --lx:0px; --ly:0px; }
.wrap { height:100%; display:flex; flex-direction:column; }
svg { flex:1; width:100%; min-height:0; }
.eye { fill:var(--eye); transform-box:fill-box; transform-origin:center;
  transform: translate(var(--lx), var(--ly)) scale(var(--s), calc(var(--s) * var(--open)));
  transition: transform .18s ease-out, fill .4s; filter: drop-shadow(0 0 var(--glow) var(--eye)); }
:host(.blink) .eye { --open:.06 !important; transition: transform .07s; }
:host([mood=listening]) { --eye:#b8f6ff; --s:1.15; --glow:34px; }
:host([mood=thinking]) { --eye:#ffb547; --open:.5; }
:host([mood=thinking]) .eye { animation: dart 1.1s ease-in-out infinite; }
:host([mood=talking]) { --eye:#4dffc3; }
:host([mood=talking]) .eye { animation: talk .38s ease-in-out infinite alternate; }
:host([mood=sleepy]) { --open:.16; --glow:6px; }
:host([mood=sleepy]) .wrap { opacity:.3; }
:host([mood=worried]) { --eye:#ff4d5e; --open:.7; --glow:26px; }
:host([mood=offline]) { --eye:#3a4450; --open:.07; --glow:0px; }
@keyframes dart { 0%,100% { transform: translate(-55px,-10px) scale(1,.5); } 50% { transform: translate(55px,-10px) scale(1,.5); } }
@keyframes talk { from { transform: scale(1,1); } to { transform: scale(1.05,.78); } }
.strip { display:flex; justify-content:space-between; align-items:center; padding:0 48px 28px; font-size:38px; }
.time { font-size:54px; color:#d6e2ee; font-variant-numeric: tabular-nums; }
.kuma { font-size:30px; padding:6px 20px; border-radius:999px; background:#0e1a14; color:#5fe39a; }
.kuma.bad { background:#2a0d0d; color:#ff6b6b; }
.kuma:empty, .pi:empty { display:none; }
.side { display:flex; flex-direction:column; align-items:flex-end; gap:8px; }
.pi { font-size:24px; color:#6f8295; }
.pi.hot { color:#ffb547; }
`;

const HTML = `<style>${STYLE}</style><div class="wrap">
<svg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet" aria-label="Jarvis eyes">
  <rect class="eye" x="240" y="150" width="170" height="260" rx="85"/>
  <rect class="eye" x="590" y="150" width="170" height="260" rx="85"/>
</svg>
<div class="strip"><span class="time"></span><span class="weather"></span><span class="side"><span class="kuma"></span><span class="pi"></span></span></div></div>`;

const rand = (a, b) => a + Math.random() * (b - a);

const Base = typeof HTMLElement === "undefined" ? class {} : HTMLElement; // lets node import the pure helpers
class JarvisEyesCard extends Base {
  setConfig(config) { this._cfg = { ...DEFAULTS, ...(config || {}) }; }
  getCardSize() { return 12; }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) { this.attachShadow({ mode: "open" }).innerHTML = HTML; }
    const c = this._cfg || DEFAULTS;
    const night = hass.states[c.night] && hass.states[c.night].state === "on";
    const sat = hass.states[c.satellite];
    const k = kumaSummary(hass);
    const mood = moodFor(sat && sat.state, night, k.down.length > 0);
    if (this.getAttribute("mood") !== mood) {
      this.setAttribute("mood", mood);
      this.style.setProperty("--lx", "0px"); this.style.setProperty("--ly", "0px");
    }
    this._setText(".weather", weatherText(hass.states[c.weather]));
    const kuma = this.shadowRoot.querySelector(".kuma");
    const text = k.total === 0 ? "" : k.down.length ? `● ${k.down.length} down: ${k.down.join(", ")}` : `● All ${k.total} up`;
    this._setText(".kuma", text);
    kuma.classList.toggle("bad", k.down.length > 0);
    const p = piSummary(hass, c);
    this._setText(".pi", p.text);
    this.shadowRoot.querySelector(".pi").classList.toggle("hot", p.hot);
    this._tick();
  }

  _setText(sel, text) {
    const el = this.shadowRoot.querySelector(sel);
    if (el.textContent !== text) el.textContent = text; // skip no-op writes so dashcast sends nothing
  }

  _tick() {
    if (!this._hass || !this.shadowRoot) return;
    const tz = this._hass.config && this._hass.config.time_zone; // dashcast's browser may run in UTC
    this._setText(".time", new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: tz }));
  }

  _later(fn, ms) { // every timeout is tracked so disconnect stops all of them
    const t = setTimeout(() => { this._timers.delete(t); fn(); }, ms);
    this._timers.add(t);
  }

  connectedCallback() {
    this.disconnectedCallback(); // never run two sets of timers
    this._clock = setInterval(() => this._tick(), 15000);
    this._timers = new Set();
    const loop = (fn, a, b) => this._later(() => { fn(); loop(fn, a, b); }, rand(a, b));
    loop(() => this._blink(), 3000, 7000);
    loop(() => this._glance(), 7000, 14000);
  }

  disconnectedCallback() {
    clearInterval(this._clock);
    for (const t of this._timers || []) clearTimeout(t);
    this._timers = new Set();
  }

  _blink() {
    const m = this.getAttribute("mood");
    if (!["idle", "listening", "worried"].includes(m)) return;
    this.classList.add("blink");
    this._later(() => this.classList.remove("blink"), 130);
    if (Math.random() < 0.2) this._later(() => { this.classList.add("blink"); this._later(() => this.classList.remove("blink"), 130); }, 300);
  }

  _glance() {
    if (this.getAttribute("mood") !== "idle") return;
    const pick = (opts) => opts[Math.floor(Math.random() * opts.length)];
    this.style.setProperty("--lx", `${pick([-70, -40, 40, 70])}px`);
    this.style.setProperty("--ly", `${pick([-25, 0, 0, 20])}px`);
    this._later(() => { this.style.setProperty("--lx", "0px"); this.style.setProperty("--ly", "0px"); }, rand(1500, 3500));
  }
}

if (typeof customElements !== "undefined" && !customElements.get("jarvis-eyes-card")) {
  customElements.define("jarvis-eyes-card", JarvisEyesCard);
  (window.customCards = window.customCards || []).push({ type: "jarvis-eyes-card", name: "Jarvis eyes" });
}
