// Jarvis eyes: a Lovelace card that draws two animated eyes reacting to the voice satellite,
// with a strip of time, weather and Uptime Kuma status underneath. No dependencies, no build step.

import { HOME_CSS, HOME_HTML, iconFor, appColor } from "./jarvis-home.js?v=2";
export { iconFor, appColor };

const DEFAULTS = {
  satellite: "assist_satellite.living_room_roberto_ai_assist_satellite",
  weather: "weather.home",
  night: "switch.living_room_roberto_ai_night_mode",
  pi_temp: "sensor.system_monitor_processor_temperature",
  pi_cpu: "sensor.system_monitor_processor_use",
  pi_mem: "sensor.system_monitor_memory_usage",
  tv: "media_player.family_room_tv",
  music: "media_player.roberto_ai", // the Echo as a Music Assistant player
  movie: "sensor.jarvis_newest_movie",
  jellyfin: "", // base URL for posters; set in the dashboard config, never in this repo
  font: "/local/jarvis-condensed.ttf?v=1", // Roboto Condensed (OFL), card/fonts/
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
  if (!m) return null;
  const mins = m.RunTimeTicks > 0 ? Math.round(m.RunTimeTicks / 6e8) : 0; // Jellyfin ticks are 100 ns
  const runtime = mins ? (mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`) : "";
  return { id: m.Id, name: m.Name, rating: m.OfficialRating, year: m.ProductionYear, runtime };
}

const SOURCES = { pandora: "Pandora", tunein: "Radio", radiobrowser: "Radio", internet_archive: "Internet Archive",
  jellyfin: "Jellyfin", library: "Library" };
export function nowPlaying(hass, cfg) {
  const c = { ...DEFAULTS, ...(cfg || {}) };
  const st = ((hass && hass.states) || {})[c.music];
  const a = (st && st.attributes) || {};
  if (!st || st.state !== "playing" || !a.media_title) return null; // paused or stopped: no card
  const pic = String(a.entity_picture || "");
  return { title: a.media_title, artist: a.media_artist || "", album: a.media_album_name || "",
    source: SOURCES[String(a.media_content_id || "").split("://")[0].toLowerCase()] || "Music",
    art: /^(\/api\/|https?:\/\/)/.test(pic) ? pic : "" }; // HA proxy path or http(s) only
}

export function activeCards(hass, cfg) {
  const c = { ...DEFAULTS, ...(cfg || {}) };
  const s = (hass && hass.states) || {};
  const on = (st, off) => st && !off.includes(st.state);
  const cards = ["clock"];
  if (on(s[c.weather], GONE)) cards.push("weather");
  if (kumaSummary(hass).down.length) cards.push("homelab"); // all up = green dot on the clock
  if (on(s[c.tv], TV_OFF)) cards.push("tv");
  if (nowPlaying(hass, c)) cards.push("music");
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
  const down = [], since = [];
  let total = 0;
  for (const [id, reg] of Object.entries(entities)) {
    if (reg.platform !== "uptime_kuma" || !id.endsWith("_status") || !states[id]) continue;
    total++;
    if (states[id].state === "down") {
      const friendly = (states[id].attributes || {}).friendly_name;
      down.push(friendly ? friendly.replace(/\s*status$/i, "") : id);
      since.push(states[id].last_changed || "");
    }
  }
  return { total, down, since }; // since[i] = when down[i] went down (ISO), "" if unknown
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

// Biggest font (px) that keeps text inside its box: budget ~ box width / average glyph width ratio
export const fitSize = (text, max, budget, min) =>
  Math.max(min, Math.min(max, Math.round(budget / Math.max(1, String(text || "").length))));


let fontAsked = false; // one FontFace per page; registered on document so the shadow root can use it
function loadFont(url) {
  if (fontAsked || !url || typeof FontFace === "undefined" || typeof document === "undefined") return;
  fontAsked = true;
  const f = new FontFace("Jarvis Condensed", `url("${url}")`, { weight: "100 900" });
  f.load().then(() => document.fonts.add(f)).catch(() => {}); // no font: the fallback stack still reads fine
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
${HOME_CSS}`;

const HTML = `<style>${STYLE}</style><div class="wrap">
<svg viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid meet" aria-label="Jarvis eyes">
  <rect class="eye" x="240" y="150" width="170" height="260" rx="85"/>
  <rect class="eye" x="590" y="150" width="170" height="260" rx="85"/>
</svg>
<div class="strip"><span class="time"></span><span class="weather"></span><span class="side"><span class="kuma"></span><span class="pi"></span></span></div></div>
${HOME_HTML}`;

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
      loadFont((this._cfg || DEFAULTS).font);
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
    const shown = this.shadowRoot.querySelector(".card.on"); // e.g. music stopped: leave its card now, not at the next turn
    if (this.getAttribute("view") === "cards" && shown && !activeCards(hass, c).includes(shown.dataset.card)) this._showCard();
    this._subscribeForecast();
    this._tick();
  }

  _fillCards(hass, c, k) {
    const s = hass.states;
    const $ = (sel) => this.shadowRoot.querySelector(sel);
    $(".ok").classList.toggle("hide", !(k.total > 0 && k.down.length === 0));
    const w = s[c.weather];
    const wa = (w && w.attributes) || {};
    this._setText(".w-deg", wa.temperature === undefined ? "" : `${Math.round(wa.temperature)}°`);
    const high = this._forecast && this._forecast[0] && this._forecast[0].temperature;
    const low = this._forecast && this._forecast[0] && this._forecast[0].templow;
    this._setText(".w-cond", condText(w && w.state));
    this._setText(".w-hilo", [high === undefined ? "" : `High ${Math.round(high)}°`, low === undefined ? "" : `low ${Math.round(low)}°`].filter(Boolean).join(", "));
    this._setAttr(".w-icon use", "href", iconFor(w && w.state));
    this._setText(".h-count", k.down.length ? `${k.down.length} service${k.down.length === 1 ? "" : "s"} down` : "");
    const tz = hass.config && hass.config.time_zone;
    const shown = k.down.length > 3 ? 2 : 3; // a 4th row would run off the card: show 2 + "N more"
    const rows = k.down.slice(0, shown).map((name, i) => {
      const t = k.since[i] ? new Date(k.since[i]) : null;
      return [name, t && !isNaN(t) ? `since ${t.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: tz })}` : ""];
    });
    if (k.down.length > shown) rows.push([`+${k.down.length - shown} more`, ""]);
    const rowsKey = JSON.stringify(rows);
    if (rowsKey !== this._rowsKey) {
      this._rowsKey = rowsKey;
      $(".h-list").replaceChildren(...rows.map(([name, when]) => {
        const li = document.createElement("li"), small = document.createElement("small");
        small.textContent = when;
        li.append(name, small);
        return li;
      }));
    }
    const tv = s[c.tv];
    const app = tv ? (tv.attributes || {}).source || condText(tv.state) : "";
    const brand = appColor(app);
    this._setText(".t-badge", app);
    this._setStyle(".t-badge", "fontSize", `${fitSize(app, 96, 560, 40)}px`);
    this._setStyle(".t-badge", "background", brand.bg);
    this._setStyle(".t-badge", "color", brand.fg);
    this._setText(".t-app", app);
    this._setStyle(".t-app", "fontSize", `${fitSize(app, 132, 1150, 72)}px`);
    this._setText(".t-name", (tv && (tv.attributes || {}).friendly_name) || "TV");
    $(".tv").classList.toggle("playing", !!tv && tv.state === "playing");
    this._setText(".t-state", tv && tv.state === "playing" ? "Playing" : tv && tv.state === "paused" ? "Paused" : "On");
    const mu = nowPlaying(hass, c);
    if (mu) {
      this._setText(".u-src", `Now playing \u00b7 ${mu.source}`);
      this._setText(".u-title", mu.title);
      this._setStyle(".u-title", "fontSize", `${fitSize(mu.title, 84, 1000, 56)}px`);
      this._setText(".u-artist", mu.artist);
      this._setText(".u-album", mu.album);
      const art = $(".art img");
      if (art.getAttribute("src") !== mu.art) mu.art ? art.setAttribute("src", mu.art) : art.removeAttribute("src");
      $(".art").classList.toggle("blank", !mu.art);
    }
    const m = newestMovie(hass, c);
    if (m) {
      this._setText(".m-name", m.name || "");
      this._setStyle(".m-name", "fontSize", `${fitSize(m.name, 96, 1500, 60)}px`);
      this._setText(".m-rating", m.rating || "");
      this._setText(".m-year", m.year ? String(m.year) : "");
      this._setText(".m-run", m.runtime);
      const img = $(".poster img");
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
    const NS = "http://www.w3.org/2000/svg";
    box.replaceChildren(...days.map((d) => {
      const el = document.createElement("div");
      el.className = "day slab";
      el.title = condText(d.condition);
      const icon = document.createElementNS(NS, "svg"), use = document.createElementNS(NS, "use");
      icon.setAttribute("viewBox", "0 0 100 100");
      use.setAttribute("href", iconFor(d.condition));
      icon.append(use);
      const text = document.createElement("div"), name = document.createElement("b");
      name.textContent = new Date(d.datetime).toLocaleDateString([], { weekday: "short", timeZone: tz });
      const temps = document.createElement("span"), hi = document.createElement("em");
      hi.textContent = `${Math.round(d.temperature)}°`;
      temps.append(hi, d.templow === undefined ? "" : ` ${Math.round(d.templow)}°`);
      text.append(name, temps);
      el.append(icon, text);
      return el;
    }));
  }

  _subscribeForecast() {
    const conn = this._hass && this._hass.connection;
    if (this._unsubForecast || !conn || !conn.subscribeMessage || !this.isConnected) return;
    const entity = (this._cfg || DEFAULTS).weather;
    this._unsubForecast = conn.subscribeMessage((msg) => {
      this._forecast = msg.forecast || [];
      this._renderDays();
      if (this._hass) this._fillCards(this._hass, this._cfg || DEFAULTS, kumaSummary(this._hass)); // "high" line
    },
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
    const list = night ? ["night"] : activeCards(this._hass, this._cfg);
    if (this._idx >= list.length) this._idx = 0;
    const name = list[this._idx];
    for (const sec of this.shadowRoot.querySelectorAll(".card")) sec.classList.toggle("on", sec.dataset.card === name);
    const dots = this.shadowRoot.querySelector(".dots");
    dots.dataset.card = name;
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

  _setAttr(sel, name, value) {
    const el = this.shadowRoot.querySelector(sel);
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  _setStyle(sel, prop, value) {
    const el = this.shadowRoot.querySelector(sel);
    if (el.style[prop] !== value) el.style[prop] = value;
  }

  _tick() {
    if (!this._hass || !this.shadowRoot) return;
    const tz = this._hass.config && this._hass.config.time_zone; // dashcast's browser may run in UTC
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: tz });
    this._setText(".time", time);
    const bare = time.replace(/\s?[AP]M$/i, "");
    this._setText(".c-time", bare);
    this._setText(".c-ampm", (time.match(/[AP]M$/i) || [""])[0].toUpperCase());
    this._setText(".n-time", bare);
    const day = now.toLocaleDateString([], { weekday: "long", timeZone: tz });
    const date = now.toLocaleDateString([], { month: "long", day: "numeric", timeZone: tz });
    this._setText(".c-date", `${day}, ${date}`);
    this._setText(".n-date", `${day}, ${date}`);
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
