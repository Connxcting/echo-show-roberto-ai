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

const condText = (c) => (c ? CONDITIONS[c] || c.charAt(0).toUpperCase() + c.slice(1) : "");

function weatherText(st) {
  if (!st || st.state === "unavailable") return "";
  const a = st.attributes || {};
  const t = a.temperature;
  const cond = condText(st.state);
  return t === undefined ? cond : `${Math.round(t)}${a.temperature_unit || "°"}  ${cond}`;
}

const STYLE = `
:host { display:block; position:relative; height:100vh; background:#05070b; color:#8fa3b8; overflow:hidden;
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
/* Home screen cards: one layer over the eyes, built once, sections faded in and out */
.cards { position:absolute; inset:0; background:#05070b; opacity:0; pointer-events:none; transition:opacity .3s;
  color:#e8f0f7; touch-action:manipulation; }
:host([view=cards]) .cards, :host([view=night]) .cards { opacity:1; pointer-events:auto; }
:host([view=cards]) .wrap, :host([view=night]) .wrap { visibility:hidden; }
:host([view=cards]) .eye, :host([view=night]) .eye { animation-play-state:paused; }
.card { position:absolute; inset:0 0 70px; display:flex; flex-direction:column; align-items:center;
  justify-content:center; gap:18px; opacity:0; transition:opacity .3s; text-align:center; padding:0 60px; }
.card.on { opacity:1; }
:host([view=night]) .card.on { opacity:.4; } /* dim but still 3.4:1, readable from bed */
:host([view=night]) .dots, :host([view=night]) .okdot { display:none; }
.label { font-size:34px; color:#8fa3b8; letter-spacing:.04em; }
.huge { font-size:140px; font-weight:300; line-height:1; font-variant-numeric:tabular-nums; }
.big { font-size:96px; font-weight:300; line-height:1.05; }
.mid { font-size:44px; color:#c3d1de; }
.okdot { width:22px; height:22px; border-radius:50%; background:#5fe39a; box-shadow:0 0 14px #5fe39a; }
.okdot.hide { visibility:hidden; }
.days { display:flex; gap:70px; margin-top:20px; }
.day { display:flex; flex-direction:column; gap:6px; font-size:32px; color:#c3d1de; }
.day b { font-size:40px; color:#e8f0f7; font-weight:500; }
.card.bad .big { color:#ff6b6b; }
.movie { flex-direction:row; gap:56px; }
.movie img { height:560px; max-width:380px; object-fit:contain; border-radius:14px; }
.movie .info { display:flex; flex-direction:column; gap:16px; align-items:flex-start; text-align:left; max-width:640px; }
.movie .big { font-size:72px; }
.dots { position:absolute; left:0; right:0; bottom:28px; display:flex; justify-content:center; gap:14px; }
.dots i { width:12px; height:12px; border-radius:50%; background:#ffffff60; } /* 3.4:1 on the background */
.dots i.on { background:#fff; }
`;

const HTML = `<style>${STYLE}</style><div class="wrap">
<svg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet" aria-label="Jarvis eyes">
  <rect class="eye" x="240" y="150" width="170" height="260" rx="85"/>
  <rect class="eye" x="590" y="150" width="170" height="260" rx="85"/>
</svg>
<div class="strip"><span class="time"></span><span class="weather"></span><span class="side"><span class="kuma"></span><span class="pi"></span></span></div></div>
<div class="cards" aria-label="Home screen">
  <section class="card" data-card="clock"><div class="huge c-time"></div><div class="mid c-date"></div><div class="okdot" title="Homelab all up"></div></section>
  <section class="card" data-card="weather"><div class="big w-now"></div><div class="days"></div></section>
  <section class="card bad" data-card="homelab"><div class="label">HOMELAB</div><div class="big h-count"></div><div class="mid h-names"></div></section>
  <section class="card" data-card="tv"><div class="label">FAMILY ROOM TV</div><div class="big t-app"></div></section>
  <section class="card movie" data-card="movie"><img alt="" decoding="async"><div class="info"><div class="label">NEWEST MOVIE</div><div class="big m-name"></div><div class="mid m-meta"></div></div></section>
  <div class="dots"></div>
</div>`;

const rand = (a, b) => a + Math.random() * (b - a);

const Base = typeof HTMLElement === "undefined" ? class {} : HTMLElement; // lets node import the pure helpers
class JarvisEyesCard extends Base {
  setConfig(config) { this._cfg = { ...DEFAULTS, ...(config || {}) }; }
  getCardSize() { return 12; }

  set hass(hass) {
    this._hass = hass;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).innerHTML = HTML;
      this.shadowRoot.querySelector(".cards").addEventListener("pointerup", () => this._skip(), { passive: true });
      this._loadedAt = Date.now();
    }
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
    const satState = sat && sat.state;
    if (satState !== this._satState) { // remember when Jarvis went quiet; a fresh page counts as long ago
      this._idleSince = this._satState === undefined ? 0 : Date.now();
      this._satState = satState;
    }
    this._night = night;
    this._fillCards(hass, c, k);
    this._subscribeForecast();
    this._tick();
  }

  _fillCards(hass, c, k) {
    const s = hass.states;
    this.shadowRoot.querySelector(".okdot").classList.toggle("hide", !(k.total > 0 && k.down.length === 0));
    const w = s[c.weather];
    this._setText(".w-now", weatherText(w));
    this._setText(".h-count", k.down.length ? `${k.down.length} down` : "");
    this._setText(".h-names", k.down.join(", "));
    const tv = s[c.tv];
    this._setText(".t-app", tv ? (tv.attributes || {}).source || condText(tv.state) : "");
    const m = newestMovie(hass, c);
    if (m) {
      this._setText(".m-name", m.name || "");
      this._setText(".m-meta", [m.year, m.rating].filter(Boolean).join("  ·  "));
      const img = this.shadowRoot.querySelector(".movie img");
      const src = `${c.jellyfin.replace(/\/$/, "")}/Items/${encodeURIComponent(m.id)}/Images/Primary?maxWidth=400`;
      if (img.getAttribute("src") !== src) img.setAttribute("src", src); // one reused image, reloaded only on change
    }
    this._renderDays();
  }

  _renderDays() {
    const days = (this._forecast || []).slice(1, 4); // [0] is today, already on the "now" line
    const key = JSON.stringify(days.map((d) => [d.datetime, d.condition, d.temperature, d.templow]));
    if (key === this._daysKey) return;
    this._daysKey = key;
    const tz = this._hass && this._hass.config && this._hass.config.time_zone;
    const box = this.shadowRoot.querySelector(".days");
    box.replaceChildren(...days.map((d) => {
      const el = document.createElement("div");
      el.className = "day";
      const name = document.createElement("b");
      name.textContent = new Date(d.datetime).toLocaleDateString([], { weekday: "short", timeZone: tz });
      const hi = Math.round(d.temperature), lo = d.templow === undefined ? "" : ` / ${Math.round(d.templow)}°`;
      el.append(name, `${condText(d.condition)}`, document.createElement("br"), `${hi}°${lo}`);
      return el;
    }));
  }

  _subscribeForecast() {
    const conn = this._hass && this._hass.connection;
    if (this._unsubForecast || !conn || !conn.subscribeMessage || !this.isConnected) return;
    const entity = (this._cfg || DEFAULTS).weather;
    this._unsubForecast = conn.subscribeMessage((msg) => { this._forecast = msg.forecast || []; this._renderDays(); },
      { type: "weather/subscribe_forecast", forecast_type: "daily", entity_id: entity })
      .catch(() => { this._unsubForecast = undefined; }); // no forecast: the card just shows "now"
  }

  _updateView() {
    const now = Date.now();
    const view = showCards(this._satState, this._night, this._idleSince || 0, now);
    if (view === "eyes" && this._satState === "idle") { // come back to the cards when the 30 s are up
      this._once("resume", () => this._updateView(), RESUME_MS - (now - this._idleSince) + 50);
    }
    if (this.getAttribute("view") === view) return;
    this.setAttribute("view", view);
    this._cancel("rotate");
    this._idx = 0; // always start at the clock
    this._showCard();
    if (view === "cards") this._once("rotate", () => this._rotate(), CARD_MS);
  }

  _rotate() {
    this._idx = nextIndex(this._idx || 0, activeCards(this._hass, this._cfg).length);
    this._showCard();
    this._once("rotate", () => this._rotate(), CARD_MS);
  }

  _showCard() {
    const night = this.getAttribute("view") === "night";
    const list = night ? ["clock"] : activeCards(this._hass, this._cfg);
    if (this._idx >= list.length) this._idx = 0;
    const name = list[this._idx];
    for (const sec of this.shadowRoot.querySelectorAll(".card")) sec.classList.toggle("on", sec.dataset.card === name);
    const dots = this.shadowRoot.querySelector(".dots");
    if (dots.children.length !== list.length) dots.replaceChildren(...list.map(() => document.createElement("i")));
    [...dots.children].forEach((d, i) => d.classList.toggle("on", i === this._idx));
  }

  _skip() {
    if (this.getAttribute("view") !== "cards") return;
    this._cancel("rotate");
    this._rotate();
  }

  _once(name, fn, ms) { // one named timer at a time, so nothing stacks up over days
    this._cancel(name);
    this._named = this._named || {};
    this._named[name] = setTimeout(() => { delete this._named[name]; fn(); }, Math.max(0, ms));
  }

  _cancel(name) {
    if (this._named && this._named[name]) { clearTimeout(this._named[name]); delete this._named[name]; }
  }

  _setText(sel, text) {
    const el = this.shadowRoot.querySelector(sel);
    if (el.textContent !== text) el.textContent = text; // skip no-op writes so dashcast sends nothing
  }

  _tick() {
    if (!this._hass || !this.shadowRoot) return;
    const tz = this._hass.config && this._hass.config.time_zone; // dashcast's browser may run in UTC
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: tz });
    this._setText(".time", time);
    this._setText(".c-time", time.replace(/\s?[AP]M$/i, ""));
    this._setText(".c-date", now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric", timeZone: tz }));
    // Nightly fresh page at 3 AM (HA time) so a long-running kiosk can't slowly fill its memory
    const hm = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz });
    if (hm === "03:00" && Date.now() - (this._loadedAt || 0) > 3600000 && typeof location !== "undefined") location.reload();
    this._updateView();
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
    for (const name of Object.keys(this._named || {})) this._cancel(name);
    this.removeAttribute("view"); // so reconnecting starts the cards again
    const unsub = this._unsubForecast;
    this._unsubForecast = undefined;
    if (unsub) unsub.then((f) => f && f()).catch(() => {});
  }

  _blink() {
    if (this.getAttribute("view") !== "eyes") return; // eyes hidden: don't animate behind the cards
    const m = this.getAttribute("mood");
    if (!["idle", "listening", "worried"].includes(m)) return;
    this.classList.add("blink");
    this._later(() => this.classList.remove("blink"), 130);
    if (Math.random() < 0.2) this._later(() => { this.classList.add("blink"); this._later(() => this.classList.remove("blink"), 130); }, 300);
  }

  _glance() {
    if (this.getAttribute("mood") !== "idle" || this.getAttribute("view") !== "eyes") return;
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
