// Jarvis idle home screen cards: look (CSS), markup and icons. Imported by jarvis-eyes-card.js, which fills them in.
// Design "Afterglow" (docs/design/home-screen-v2, Direction A) with one colour per card so each is easy to remember.
// Cards fade through black (his choice, 2026-12-16): the stream drops to half size for that ~1 s, sharp again after.
// The Pi's Chrome renders this and streams changed tiles to the Echo: glows are static, cards fade (see above),
// and only small spots move (status dot, TV and music bars, alert ring while something is down). No network requests.
// Bump the ?v= in the card's import when this file changes: HA caches /local files for 31 days.

const WX_ICON = { sunny: "sun", "clear-night": "moon", partlycloudy: "pcloudy", cloudy: "cloud", rainy: "rain",
  pouring: "rain", lightning: "storm", "lightning-rainy": "storm", hail: "snow", snowy: "snow", "snowy-rainy": "snow",
  fog: "fog", windy: "wind", "windy-variant": "wind", exceptional: "alert" };
export const iconFor = (condition) => `#i-${WX_ICON[condition] || "cloud"}`;

// Streaming app badge colours (colour + name only, no logos). Unknown apps get slate.
const APPS = { netflix: ["#e50914", "#fff"], hulu: ["#1ce783", "#031a0d"], youtube: ["#ff0033", "#fff"],
  "prime video": ["#0f79d0", "#fff"], "disney+": ["#113ccf", "#fff"], "hbo max": ["#5822b4", "#fff"], max: ["#5822b4", "#fff"],
  peacock: ["#f2f2f2", "#000"], "paramount+": ["#0064ff", "#fff"], tubi: ["#7408ff", "#fff"], plex: ["#e5a00d", "#1f1300"] };
export function appColor(app) {
  const v = APPS[String(app || "").trim().toLowerCase()];
  return v ? { bg: v[0], fg: v[1] } : { bg: "#3a4a60", fg: "#fff" };
}

const CLOUD = '<path d="M24 74a16 16 0 0 1 2-31 22 22 0 0 1 42 5 13 13 0 0 1-2 26z" fill="#e3eaf3"/>';
const HICLOUD = '<path d="M26 60a15 15 0 0 1 2-29 20 20 0 0 1 38 5 12 12 0 0 1-2 24z" fill="#c9d6e6"/>';
export const ICONS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-sun" viewBox="0 0 100 100"><circle cx="50" cy="50" r="19" fill="#ffd36a"/><g stroke="#ffd36a" stroke-width="6" stroke-linecap="round"><path d="M50 10v10M50 80v10M10 50h10M80 50h10M22 22l7 7M71 71l7 7M78 22l-7 7M29 71l-7 7"/></g></symbol>
<symbol id="i-moon" viewBox="0 0 100 100"><path d="M60 16a34 34 0 1 0 26 48A28 28 0 0 1 60 16z" fill="#f3e7b5"/></symbol>
<symbol id="i-pcloudy" viewBox="0 0 100 100"><circle cx="38" cy="38" r="15" fill="#ffc062"/><path d="M26 78a15 15 0 0 1 2-29 20 20 0 0 1 38 5 12 12 0 0 1-2 24z" fill="#f2f6fb"/></symbol>
<symbol id="i-cloud" viewBox="0 0 100 100">${CLOUD}</symbol>
<symbol id="i-rain" viewBox="0 0 100 100">${HICLOUD}<g stroke="#7fd3ff" stroke-width="6" stroke-linecap="round"><path d="M34 72l-5 14M52 72l-5 14M70 72l-5 14"/></g></symbol>
<symbol id="i-storm" viewBox="0 0 100 100">${HICLOUD}<path d="M54 62l-12 18h10l-6 14 18-22H54l6-10z" fill="#ffd36a"/></symbol>
<symbol id="i-snow" viewBox="0 0 100 100">${HICLOUD}<g fill="#fff"><circle cx="34" cy="76" r="5"/><circle cx="52" cy="84" r="5"/><circle cx="70" cy="76" r="5"/></g></symbol>
<symbol id="i-fog" viewBox="0 0 100 100"><g stroke="#c9d6e6" stroke-width="7" stroke-linecap="round"><path d="M18 38h64M26 54h56M18 70h52"/></g></symbol>
<symbol id="i-wind" viewBox="0 0 100 100"><g fill="none" stroke="#c9eaff" stroke-width="7" stroke-linecap="round"><path d="M14 40h48a10 10 0 1 0-10-10M14 58h62a10 10 0 1 1-10 10M14 76h30"/></g></symbol>
<symbol id="i-tv" viewBox="0 0 64 64"><g class="ic"><rect x="6" y="10" width="52" height="34" rx="6"/><path d="M22 54h20M32 44v10"/></g></symbol>
<symbol id="i-film" viewBox="0 0 64 64"><g class="ic"><rect x="8" y="10" width="48" height="44" rx="6"/><path d="M8 22h48M8 42h48M20 10v44M44 10v44"/></g></symbol>
<symbol id="i-alert" viewBox="0 0 64 64"><g class="ic" stroke-width="4"><path d="M32 8L58 54H6z"/><path d="M32 26v14M32 47v1"/></g></symbol>
<symbol id="i-note" viewBox="0 0 64 64"><g class="ic"><path d="M24 48V14l28-6v32"/><circle cx="17" cy="48" r="7"/><circle cx="45" cy="40" r="7"/></g></symbol>
<symbol id="i-nmoon" viewBox="0 0 64 64"><path d="M44 8a24 24 0 1 0 12 34A20 20 0 0 1 44 8z" fill="currentColor"/></symbol>
</defs></svg>`;

// One colour per card: background tint (--bg1/--bg2), main light (--a), second light (--a2). The active dot takes --a.
const CARD_COLOURS = { clock: ["#060a14", "#0c1a2e", "#3fe0ff", "#6e78ff"], wx: ["#0e0a1a", "#2a1836", "#ffb347", "#ff6f61"],
  tv: ["#04100b", "#0a2a1d", "#5fe39a", "#25b6a6"], mv: ["#110610", "#2c0f26", "#ff7aa8", "#a64dff"],
  al: ["#130608", "#2c0b12", "#ff7a85", "#ff3b4f"], mu: ["#0a0718", "#1e1546", "#b3a6ff", "#ff6fd8"] };
const DOT = { clock: "clock", wx: "weather", tv: "tv", mv: "movie", al: "homelab", mu: "music" };
const colourCss = Object.entries(CARD_COLOURS).map(([k, [b1, b2, a, a2]]) =>
  `.${k} { --bg1:${b1}; --bg2:${b2}; --a:${a}; --a2:${a2}; } .dots[data-card=${DOT[k]}] i.on { background:${a}; }`).join("\n");

export const HOME_CSS = `
.cards { position:absolute; inset:0; background:#000; opacity:0; pointer-events:none; transition:opacity .3s; color:#eef5fc;
  touch-action:manipulation; --f:"Jarvis Condensed","Roboto Condensed","Liberation Sans Narrow",system-ui,sans-serif;
  font-family:var(--f); --tx2:#b4c6da; --line:#a0d7ff38; }
:host([view=cards]) .cards, :host([view=night]) .cards { opacity:1; pointer-events:auto; }
:host([view=cards]) .wrap, :host([view=night]) .wrap { visibility:hidden; }
:host([view=cards]) .eye, :host([view=night]) .eye { animation-play-state:paused; }
.card { position:absolute; inset:0; overflow:hidden; visibility:hidden; opacity:0; transition:opacity .6s ease, visibility 0s linear .6s; background:radial-gradient(120% 90% at 50% 0%,var(--bg2),var(--bg1) 70%); }
.card.on { visibility:visible; opacity:1; transition:opacity .6s ease .45s, visibility 0s; } .card:not(.on) * { animation-play-state:paused; }
.card h2 { margin:0; font-weight:600; line-height:1.05; }
${colourCss}
.glow { position:absolute; width:760px; height:760px; border-radius:50%; right:-160px; top:-260px;
  background:radial-gradient(circle,color-mix(in srgb,var(--a) 34%,transparent),transparent 66%); }
.glow.l { left:-200px; right:auto; top:auto; bottom:-340px; background:radial-gradient(circle,color-mix(in srgb,var(--a2) 26%,transparent),transparent 66%); }
.slab { background:#96c8ff17; border:2px solid var(--line); border-radius:36px; }
.k { display:flex; align-items:center; gap:18px; font-size:40px; font-weight:600; color:var(--a); } .k svg { width:56px; height:56px; flex:none; }
.ic { fill:none; stroke:currentColor; stroke-width:3.2; stroke-linecap:round; stroke-linejoin:round; }
@keyframes pulse { 50% { transform:scale(.6); opacity:.55; } }
@keyframes eq { 0%,100% { transform:scaleY(.3); } 50% { transform:scaleY(1); } }
@keyframes ripple { from { transform:scale(.8); opacity:.9; } to { transform:scale(1.5); opacity:0; } }
.dots { position:absolute; left:0; right:0; bottom:30px; display:flex; justify-content:center; gap:16px; }
.dots i { width:14px; height:14px; border-radius:7px; background:#8aa0b8; } .dots i.on { width:44px; }
:host([view=night]) .dots { display:none; }
.c-t { position:absolute; left:0; right:0; top:140px; text-align:center; font-size:300px; font-weight:300; letter-spacing:-.02em; line-height:1; font-variant-numeric:tabular-nums; }
.c-ampm { font-size:76px; font-weight:400; margin-left:16px; letter-spacing:0; color:var(--a); }
.c-date { position:absolute; left:0; right:0; top:470px; text-align:center; font-size:60px; color:var(--tx2); }
.ok { position:absolute; left:50%; top:590px; transform:translateX(-50%); display:flex; align-items:center; gap:18px; padding:16px 34px;
  border-radius:999px; font-size:36px; color:#5fe39a; background:#5fe39a1a; border:2px solid #5fe39a59; white-space:nowrap; }
.ok b { width:20px; height:20px; border-radius:50%; background:#5fe39a; box-shadow:0 0 18px #5fe39a; animation:pulse 3.2s ease-in-out infinite; }
.ok.hide { visibility:hidden; }
.w-icon { position:absolute; left:72px; top:70px; width:230px; height:230px; }
.w-deg { position:absolute; left:340px; top:56px; font-size:250px; font-weight:300; line-height:1; letter-spacing:-.03em; }
.w-cond { position:absolute; left:78px; top:330px; font-size:64px; font-weight:600; color:var(--a); }
.w-hilo { position:absolute; left:78px; top:410px; font-size:40px; color:var(--tx2); }
.days { position:absolute; left:72px; right:72px; bottom:90px; display:flex; gap:28px; }
.day { flex:1; padding:22px 30px; display:flex; align-items:center; gap:24px; } .day svg { width:96px; height:96px; flex:none; }
.day b { display:block; font-size:48px; font-weight:600; } .day span { font-size:40px; color:var(--tx2); } .day em { font-style:normal; color:#eef5fc; font-weight:600; }
.t-badge { position:absolute; left:72px; top:150px; width:320px; height:320px; border-radius:76px; display:flex; align-items:center;
  justify-content:center; font-weight:800; letter-spacing:-.03em; text-transform:lowercase; white-space:nowrap; overflow:hidden;
  box-shadow:0 30px 80px #00000080; }
.txt { position:absolute; left:450px; top:170px; right:72px; } .mv .txt { left:590px; top:150px; }
.t-app { margin-top:22px !important; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.t-live { display:flex; align-items:flex-end; gap:22px; margin-top:40px; font-size:40px; color:var(--tx2); }
.eq { display:none; gap:8px; align-items:flex-end; height:60px; } .tv.playing .eq { display:inline-flex; }
.eq i { width:12px; height:60px; border-radius:6px; background:var(--a); transform-origin:bottom; animation:eq 1.6s ease-in-out infinite; }
.eq i:nth-child(2) { animation-delay:-.4s; } .eq i:nth-child(3) { animation-delay:-.9s; } .eq i:nth-child(4) { animation-delay:-.2s; }
.poster { position:absolute; left:96px; top:70px; width:420px; height:630px; border-radius:28px; overflow:hidden;
  background:linear-gradient(160deg,#c2463a,#5b1f3a 60%,#2a1230); box-shadow:0 40px 90px #00000099,0 0 0 2px var(--line); }
.poster img { width:100%; height:100%; object-fit:cover; display:block; }
.m-name { margin-top:20px !important; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden; }
.m-meta { margin-top:30px; display:flex; gap:16px; font-size:38px; color:var(--tx2); }
.m-meta span { padding:8px 22px; border-radius:999px; border:2px solid var(--line); } .m-meta span:empty { display:none; }
.al .slab { position:absolute; left:72px; right:72px; top:110px; bottom:110px; border-color:#ff7a8580; background:#ff5a6e17; }
.ring { position:absolute; left:140px; top:190px; width:150px; height:150px; color:var(--a); } .ring svg { width:100%; height:100%; }
.ring::before { content:""; position:absolute; inset:-18px; border-radius:50%; border:3px solid var(--a); animation:ripple 2.6s ease-out infinite; }
.h-count { position:absolute; left:360px; top:170px; font-size:96px; color:var(--a); }
.h-list { position:absolute; left:360px; right:110px; top:320px; margin:0; padding:0; list-style:none; font-size:60px; line-height:1.45; }
.h-list li { display:flex; align-items:baseline; gap:22px; white-space:nowrap; overflow:hidden; }
.h-list li::before { content:""; width:20px; height:20px; border-radius:50%; background:var(--a); flex:none; align-self:center; }
.h-list small { font-size:38px; color:var(--tx2); }
.disc { position:absolute; left:250px; top:150px; width:460px; height:460px; border-radius:50%;
  background:radial-gradient(circle,var(--a) 0 46px,#0b0a12 47px 60px,transparent 61px),repeating-radial-gradient(circle,#15131f 0 5px,#0b0a12 5px 8px);
  box-shadow:0 30px 80px #000000a0; }
.art { position:absolute; left:72px; top:150px; width:460px; height:460px; border-radius:28px; overflow:hidden;
  background:linear-gradient(140deg,var(--a2),var(--a) 55%,#3b2a8a); box-shadow:0 40px 90px #00000099,0 0 0 2px var(--line); }
.art img { width:100%; height:100%; object-fit:cover; display:block; } .art.blank img { display:none; }
.art svg { display:none; } .art.blank svg { display:block; position:absolute; left:110px; top:110px; width:240px; height:240px; color:#ffffffd0; }
.mu .txt { left:770px; top:160px; } .mu .eq { display:inline-flex; }
.u-title { margin-top:20px !important; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden; }
.u-artist { margin-top:18px; font-size:52px; font-weight:600; color:var(--a); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.u-album { margin-top:8px; font-size:38px; color:var(--tx2); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.night { background:#000; } .n-moon { position:absolute; left:0; right:0; top:80px; display:flex; justify-content:center; color:#a8741f; }
.n-moon svg { width:72px; height:72px; }
.n-time { position:absolute; left:0; right:0; top:220px; text-align:center; font-size:300px; font-weight:300; color:#a8741f; line-height:1; font-variant-numeric:tabular-nums; }
.n-date { position:absolute; left:0; right:0; bottom:90px; text-align:center; font-size:44px; color:#a8741f; }
`;

const GLOWS = '<div class="glow"></div><div class="glow l"></div>';
export const HOME_HTML = `<div class="cards" aria-label="Home screen">${ICONS}
  <section class="card clock" data-card="clock">${GLOWS}<div class="c-t"><span class="c-time"></span><span class="c-ampm"></span></div>
    <div class="c-date"></div><div class="ok"><b></b>All systems up</div></section>
  <section class="card wx" data-card="weather">${GLOWS}<svg class="w-icon" viewBox="0 0 100 100"><use/></svg>
    <div class="w-deg"></div><div class="w-cond"></div><div class="w-hilo"></div><div class="days"></div></section>
  <section class="card al" data-card="homelab"><div class="glow"></div><div class="slab"></div>
    <div class="ring"><svg viewBox="0 0 64 64"><use href="#i-alert"/></svg></div><h2 class="h-count"></h2><ul class="h-list"></ul></section>
  <section class="card tv" data-card="tv">${GLOWS}<div class="t-badge"></div>
    <div class="txt"><div class="k"><svg viewBox="0 0 64 64"><use href="#i-tv"/></svg><span class="t-name"></span></div><h2 class="t-app"></h2>
    <div class="t-live"><span class="eq"><i></i><i></i><i></i><i></i></span><span class="t-state"></span></div></div></section>
  <section class="card mu" data-card="music">${GLOWS}<div class="disc"></div>
    <div class="art blank"><img alt="" decoding="async"><svg viewBox="0 0 64 64"><use href="#i-note"/></svg></div>
    <div class="txt"><div class="k"><svg viewBox="0 0 64 64"><use href="#i-note"/></svg><span class="u-src"></span></div><h2 class="u-title"></h2>
    <div class="u-artist"></div><div class="u-album"></div><div class="t-live"><span class="eq"><i></i><i></i><i></i><i></i></span></div></div></section>
  <section class="card mv" data-card="movie">${GLOWS}<div class="poster"><img alt="" decoding="async"></div>
    <div class="txt"><div class="k"><svg viewBox="0 0 64 64"><use href="#i-film"/></svg>New on Jellyfin</div><h2 class="m-name"></h2>
    <div class="m-meta"><span class="m-rating"></span><span class="m-year"></span><span class="m-run"></span></div></div></section>
  <section class="card night" data-card="night"><div class="n-moon"><svg viewBox="0 0 64 64"><use href="#i-nmoon"/></svg></div>
    <div class="n-time"></div><div class="n-date"></div></section>
  <div class="dots"></div>
</div>`;
