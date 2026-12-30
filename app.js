import * as tour from "./content/tour.js";
import { photos } from "./content/photos.js";
import { config } from "./content/config.js";
import { alertsFor as hoursAlerts, verdict, clock as fmt, DAYS } from "./lib/hours.js";
import { schedule as buildSchedule } from "./lib/schedule.js";
import { reportUrl } from "./lib/report.js";

const { meta, stops, parts, beforeYouGo, finish } = tour;
const themes = tour.themes ?? [];
const themesOutro = tour.themesOutro ?? "";
const shortOnTime = tour.shortOnTime ?? [];

/* ───────────────────────── State ───────────────────────── */

const KEY = `${config.slug}:v1`;
const app = document.getElementById("app");
const officialMap = config.map.officialMap;
const idx = Object.fromEntries(stops.map((s, i) => [s.id, i]));
const themeById = Object.fromEntries(themes.map((t) => [t.id, t]));
const partByN = Object.fromEntries(parts.map((p) => [p.n, p]));

/* Breaks are on the route but aren't numbered or counted as stops. */
const isBreak = (s) => s.kind === "break";
const numbered = stops.filter((s) => !isBreak(s));
const num = Object.fromEntries(numbered.map((s, i) => [s.id, i + 1]));
const label = (s) => (isBreak(s) ? s.title : `${num[s.id]}. ${s.title}`);

const WORDS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
const word = (n) => WORDS[n] ?? String(n);
const plural = (n, noun) => `${word(n)} ${noun}${n === 1 ? "" : "s"}`;
const capital = (t) => t[0].toUpperCase() + t.slice(1);
function roman(n) {
  let out = "";
  for (const [v, r] of [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]) while (n >= v) { out += r; n -= v; }
  return out;
}

const empty = () => ({ arrivals: {}, checked: {}, skipped: {}, bookings: {}, lastStop: null });
let state = load();
let map = null;
let geoWatch = null;

function load() {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return empty();
  }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode: progress just isn't kept */ }
}
function resetVisit() {
  state = empty();
  save();
}

/* ───────────────────────── Time ───────────────────────── */

const MIN = 60_000;
function duration(mins) {
  const h = Math.floor(mins / 60), m = Math.round(mins % 60);
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}

const schedule = () => buildSchedule(stops, { plannedStart: meta.plannedStart, finishTravel: finish.travel }, state);

function deltaText(d) {
  if (Math.abs(d) < 5) return "Right on your planned pace";
  return d > 0 ? `${duration(d)} behind plan` : `${duration(-d)} ahead of plan`;
}

const alertsFor = (stop, when) => (state.skipped[stop.id] ? [] : hoursAlerts(stop, Date.now(), when));

/** Warnings for booked stops ahead that you might not make. */
function bookingWarnings(sched, from = 0) {
  return stops.slice(from).flatMap((s) => {
    const b = sched.booking(s);
    if (!b || b.risk === "ok") return [];
    const text = {
      miss: `You're likely to miss your ${b.time} slot at ${s.title}. Skip a stop, or change the slot if you can.`,
      go: `You need to be on your way by now to make your ${b.time} slot at ${s.title}.`,
      tight: `Your ${b.time} slot at ${s.title} is tight. Leave the stop before by ${fmt(b.leaveBy)}.`,
    }[b.risk];
    return [{ level: "warn", text: `<a href="#/stop/${s.id}">${text}</a>` }];
  });
}

/* ───────────────────────── Icons ───────────────────────── */

const I = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 10h16M4 15h16M10 4v16M15 4v16"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  map: '<path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4zM9 4v14M15 6v14"/>',
  route: '<circle cx="6" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M8 5h7.5a3.5 3.5 0 010 7h-7a3.5 3.5 0 000 7H16"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.5"/>',
  warn: '<path d="M12 3.5l9.5 16.5h-19L12 3.5z"/><path d="M12 10v4.5M12 17v.5"/>',
  camera: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  walk: '<circle cx="13" cy="4.5" r="1.8"/><path d="M10 21l2.5-6.5L15 17v4M8.5 12l2-4.5 3.5 1 2.5 3.5M12.5 14.5l-1.5-7"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  locate: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/><circle cx="12" cy="12" r="7.5"/>',
  skip: '<path d="M5 5l9 7-9 7zM19 5v14"/>',
  cup: '<path d="M4 9h13v5a5 5 0 01-5 5H9a5 5 0 01-5-5zM17 10h1.5a2.5 2.5 0 010 5H17M8 3v3M12 3v3"/>',
  transit: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8.5 20.5L10 17M15.5 20.5L14 17M9 14h.01M15 14h.01"/>',
  // theme glyphs: a theme names one with `icon`
  book: '<path d="M12 6C9.5 4 6 4 3 5v14c3-1 6.500-1 9 1 2.500-2 6-2 9-1V5c-3-1-6.500-1-9 1zM12 6v14"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 5.500a3 3 0 010 5.500M17.500 14.500c2.200.800 3.500 2.800 3.500 5.500"/>',
  flag: '<path d="M5 21V4M5 4h12l-2.500 4L17 12H5"/>',
  star: '<path d="M12 3.500l2.600 5.300 5.900.900-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800L3.500 9.700l5.900-.900z"/>',
  palette: '<path d="M12 3a9 9 0 100 18c1.500 0 2-1 1.500-2s0-2.500 1.500-2.500h3c2 0 3-1.500 3-3.500 0-5.500-4-10-9-10z"/><circle cx="7.500" cy="11" r="1"/><circle cx="11" cy="7.500" r="1"/><circle cx="15.500" cy="8.500" r="1"/>',
  hammer: '<path d="M14 6l4 4M11 9l6-6 4 4-6 6zM13 11L4 20l-1-1 9-9"/>',
  megaphone: '<path d="M4 10v4h4l9 5V5l-9 5zM20 9v6M8 14l1.500 6H12"/>',
  ship: '<path d="M3 14h18l-3 6H6zM6 14V9h12v5M12 9V4M12 4l4 2.500"/>',
  home: '<path d="M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6"/>',
  building: '<path d="M4 9l8-5 8 5M5 9h14M7 9v9M12 9v9M17 9v9M3 21h18"/>',
  texture: '<g fill="currentColor" stroke="none"><circle cx="5" cy="5" r="1.6"/><circle cx="12" cy="4" r="1.3"/><circle cx="19" cy="6" r="1.6"/><circle cx="8" cy="11" r="1.3"/><circle cx="15" cy="12" r="1.7"/><circle cx="4.5" cy="17" r="1.4"/><circle cx="11" cy="18.5" r="1.6"/><circle cx="18.5" cy="18" r="1.3"/></g>',
  geometry: '<path d="M12 3.5l8.5 15h-17z"/><circle cx="12" cy="13.5" r="3"/>',
  repetition: '<path d="M4 4v16M9.3 4v16M14.6 4v16M20 4v16"/>',
  fortification: '<path d="M3 21V7h3.5v3H10V7h4v3h3.5V7H21v14z"/><path d="M10 21v-5h4v5"/>',
  separation: '<path d="M2 9h20M2 9v3M22 9v3M7 9v12M17 9v12M2 20h20"/>',
  landscape: '<path d="M2 15c2.5-2.5 4.5-2.5 7 0s4.5 2.5 7 0 4.5-2.5 6 0"/><path d="M2 20c2.5-2.5 4.5-2.5 7 0s4.5 2.5 7 0 4.5-2.5 6 0"/><path d="M12 11V4c3 0 5 2 5 5-2 0-5 0-5 2z"/>',
  scale: '<path d="M5 21V3h5v18M13 21v-7h6v7M2 21h20"/>',
};
const icon = (name, extra = "") =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${I[name]}</svg>`;

/* ───────────────────────── Shared bits ───────────────────────── */

const pad = (n) => String(n).padStart(2, "0");
const paras = (arr) => (arr || []).map((p) => `<p>${p}</p>`).join("");
const alertList = (alerts) =>
  alerts.length
    ? `<ul class="alerts">${alerts.map((a) => `<li class="alert ${a.level}">${icon(a.level === "warn" ? "warn" : "info")}<span>${a.text}</span></li>`).join("")}</ul>`
    : "";
const walkLink = (coords, label = "Walking directions", mode = "walking") =>
  `<a href="https://www.google.com/maps/dir/?api=1&destination=${coords[0]},${coords[1]}&travelmode=${mode}" target="_blank" rel="noopener">${icon(mode === "walking" ? "walk" : "pin", 'width="18" height="18"')}${label} ↗</a>`;
const accessLabel = {
  outdoor: null,
  free: "Free interior",
  ticketed: "Ticketed",
  booking: "Free · book ahead",
  exterior: "Exterior only",
};

/* ───────────────────────── Photos ───────────────────────── */

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const photoFor = (stopId, itemId) => photos[itemId ? `${stopId}--${itemId}` : stopId];

const reportHref = (page, path = "") => esc(reportUrl({ email: config.reportEmail, tour: config.siteName ?? config.docTitle, page, url: `${config.site}/${path}` }));
const reportLine = (page, path) => config.reportEmail ? `<p class="report">Something wrong or out of date? <a href="${reportHref(page, path)}">Report a problem</a></p>` : "";
const reportFooter = () => config.reportEmail ? `<p>Found a mistake or a bug? Email <a href="${reportHref("Home")}">${config.reportEmail}</a>.</p>` : "";

/** Short attribution line: author linked to the source page, licence linked to its deed. */
function credit(p) {
  const lic = p.licenseUrl ? `<a href="${p.licenseUrl}" target="_blank" rel="noopener license">${esc(p.license)}</a>` : esc(p.license);
  return `Photo: <a href="${p.source}" target="_blank" rel="noopener">${esc(p.author)}</a> · ${lic}`;
}

/** Full-width photo; tapping opens the viewer. */
function figure(key, { cls = "", eager = false } = {}) {
  const p = photos[key];
  if (!p) return "";
  return `<figure class="photo ${cls}">
    <button type="button" class="photo-btn" data-photo="${key}" aria-label="Enlarge photo: ${esc(p.alt)}">
      <img src="${p.src}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"${p.focus ? ` style="object-position:${p.focus}"` : ""}>
    </button>
    <figcaption>${credit(p)}</figcaption>
  </figure>`;
}

/** Small square thumbnail for a look-for item. Sits inside the item's label, so it's a button. */
function thumb(key) {
  const p = photos[key];
  if (!p) return "";
  return `<button type="button" class="thumb" data-photo="${key}" aria-label="See photo: ${esc(p.alt)}">
    <img src="${p.src}" alt="" loading="lazy" decoding="async">
  </button>`;
}

function openPhoto(key) {
  const p = photos[key];
  if (!p) return;
  openOverlay(`
    <div class="viewer" role="dialog" aria-modal="true" aria-label="${esc(p.alt)}">
      <button class="icon-btn viewer-close" type="button" data-act="close-overlay" aria-label="Close">${icon("close")}</button>
      <img src="${p.src}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}">
      <div class="viewer-cap">
        <p>${esc(p.alt)}</p>
        <p class="cred">${credit(p)} · <a href="${p.source}" target="_blank" rel="noopener">Wikimedia Commons ↗</a></p>
      </div>
    </div>`, "viewer-wrap");
}

function currentStopIndex() {
  if (state.lastStop && idx[state.lastStop] != null) return idx[state.lastStop];
  return 0;
}

function topbar(active) {
  const tab = (href, name, label) =>
    `<a class="tb-btn" href="${href}" ${active === name ? 'aria-current="page"' : ""}>${icon(name === "route" ? "route" : "map")}<span>${label}</span></a>`;
  return `
  <header class="topbar">
    <a class="brand" href="#/">${config.shortName}<small>${config.tagLabel}</small></a>
    <nav class="tb-actions" aria-label="Guide">
      ${themes.length ? `<button class="tb-btn" type="button" data-act="themes">${icon("eye")}<span>Look for</span></button>` : ""}
      ${tab("#/route", "route", "Route")}
      ${tab("#/map", "map", "Map")}
    </nav>
  </header>`;
}

function progressStrip(currentId) {
  const segs = stops
    .map((s, i) => {
      const cls = [
        state.arrivals[s.id] ? "done" : "",
        state.skipped[s.id] ? "skipped" : "",
        isBreak(s) ? "break" : "",
        s.id === currentId ? "current" : "",
        i > 0 && stops[i - 1].part !== s.part ? "part-start" : "",
      ].join(" ");
      return `<i class="${cls}"></i>`;
    })
    .join("");
  // Display only: at 6px tall it can't be a 44px tap target. The Route button in the top bar goes to the same place.
  return `<div class="progress" role="img" aria-label="Route progress: ${numbered.filter((s) => state.arrivals[s.id]).length} of ${numbered.length} stops visited">${segs}</div>`;
}

/* ───────────────────────── Views ───────────────────────── */

function viewHome() {
  const sched = schedule();
  const resume = sched.live || state.lastStop;
  const cur = stops[currentStopIndex()];
  const day = new Date().getDay();

  const today = verdict(stops, Date.now(), state.skipped);
  const todayAlerts = [{ level: today.level === "ok" ? "info" : "warn", text: `<strong>${today.headline}</strong>` }];
  for (const { stop, why } of today.closed) {
    todayAlerts.push({ level: "warn", text: `<strong>${stop.title}</strong> (stop ${num[stop.id]}): ${why.replace(" — so closed today", "")}` });
  }
  for (const note of config.today?.notes ?? []) {
    if (note.day == null || note.day === day) todayAlerts.push({ level: "info", text: note.text });
  }
  for (const s of stops.filter((x) => x.booking?.required && !state.skipped[x.id])) {
    todayAlerts.push({ level: "info", text: `Book ahead: <a href="#/stop/${s.id}">${s.title}</a> at ${state.bookings[s.id] || s.booking.time}.` });
  }
  todayAlerts.push(...bookingWarnings(sched));

  return `
  ${topbar("home")}
  <main>
    ${figure("hero", { cls: "bleed banner", eager: true })}
    <section class="hero">
      <p class="eyebrow">${meta.subtitle}</p>
      <h1>${meta.title}</h1>
      <p class="sub">From ${meta.start.short} to ${meta.finish.short} in ${plural(parts.length, "part")} and ${plural(numbered.length, "stop")}.</p>
      <div class="cta">
        ${resume
          ? `<a class="btn primary block" href="#/stop/${cur.id}">Continue · ${label(cur)}</a>
             <a class="btn block quiet" href="#/route">See the whole route</a>`
          : `<a class="btn primary block" href="#/stop/${stops[0].id}">Start the tour ${icon("next")}</a>`}
      </div>
      <dl class="facts">
        ${meta.facts.map((f, i) => `<div class="${i >= 4 || (i === meta.facts.length - 1 && i % 2 === 0) ? "wide" : ""}"><dt>${f.label}</dt><dd>${f.value}</dd></div>`).join("")}
      </dl>
      ${paras(meta.intro)}
    </section>

    <section class="home-section">
      <div class="card today" data-live>
        <h3>Today · ${DAYS[day]}</h3>
        ${alertList(todayAlerts)}
      </div>
    </section>

    ${shortSection()}

    <section class="home-section">
      <h2>Before you go</h2>
      <ul class="prep">
        ${beforeYouGo.map((b) => `
          <li class="card">
            <h3>${b.title}</h3>
            <p>${b.text}</p>
            ${b.link ? `<div class="linkrow"><a href="${b.link.url}" target="_blank" rel="noopener">${b.link.label} ↗</a></div>` : ""}
          </li>`).join("")}
      </ul>
    </section>

    ${themes.length ? `<section class="home-section">
      <h2>${capital(plural(themes.length, "thing"))} to look for</h2>
      <p class="lede">${config.themes.lede}</p>
      ${themeList(false)}
    </section>` : ""}

    <section class="home-section">
      <h2>The route</h2>
      <ul class="parts-list">
        ${parts.map((p) => {
          const ps = stops.filter((s) => s.part === p.n && !isBreak(s));
          return `<li><a class="card" href="#/stop/${stops.find((s) => s.part === p.n).id}">
            <span class="roman" aria-hidden="true">${roman(p.n)}</span>
            <span><h3>${p.title}</h3><p>${p.blurb}</p></span>
            <span class="count">${ps.length > 1 ? `${num[ps[0].id]}–${num[ps.at(-1).id]}` : ps.length ? num[ps[0].id] : ""}</span>
          </a></li>`;
        }).join("")}
      </ul>
    </section>

    <footer class="credits">
      <p class="licence"><b>Free to use, forever.</b> © ${config.year} ${config.author}. An independent guide, not affiliated with ${config.notAffiliated}. Tour text: <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noopener license">CC BY-NC-SA 4.0</a> (share it, but don't sell it).${config.repo ? ` Code: <a href="${config.repo}" target="_blank" rel="noopener">AGPL-3.0, on GitHub</a>.` : ""}</p>
      ${reportFooter()}
      <p>Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. ${officialMap?.gridNote ? `Grid references refer to the <a href="${officialMap.url}" target="_blank" rel="noopener">${officialMap.gridNote}</a>${officialMap.gridOwner ? ` (${officialMap.gridOwner})` : ""}. ` : ""}Opening details change, so check venues' own pages before you go.</p>
      ${Object.keys(photos).length ? `<details class="photo-credits">
        <summary>Photo credits</summary>
        <p>All photos are from <a href="https://commons.wikimedia.org" target="_blank" rel="noopener">Wikimedia Commons</a>, used under the licences shown. Some are cropped and resized.</p>
        <ul>${Object.entries(photos).map(([key, p]) => {
          const [stopId] = key.split("--");
          const where = key === "hero" ? "Home" : label(stops[idx[stopId]]);
          return `<li><b>${esc(where)}</b>: ${esc(p.alt)}. ${credit(p)}</li>`;
        }).join("")}</ul>
      </details>` : ""}
    </footer>
  </main>`;
}

function shortSection() {
  return shortOnTime.length
    ? `<section class="home-section"><h2>Short of time, or raining?</h2><div class="card">${paras(shortOnTime)}</div></section>`
    : "";
}

function themeList(withSpotted, focusId) {
  const all = allItems();
  return `<ul class="theme-grid">
    ${themes.map((t) => {
      const items = all.filter((x) => x.item.themes?.includes(t.id));
      const got = items.filter((x) => state.checked[x.item.id]);
      const spotted = withSpotted
        ? `<div class="meter" aria-hidden="true"><i style="width:${items.length ? (got.length / items.length) * 100 : 0}%"></i></div>
           <details class="spotted"><summary>Spotted ${got.length} of ${items.length} tagged details</summary>
             <ul>${items.map((x) => `<li>${state.checked[x.item.id] ? "✓ " : ""}<a href="#/stop/${x.stop.id}" data-close-overlay>${label(x.stop)}</a>: ${x.item.text}</li>`).join("")}</ul>
           </details>`
        : "";
      return `<li class="card ${focusId === t.id ? "focus" : ""}" id="theme-${t.id}">
        <span class="glyph">${icon(t.icon)}</span>
        <div><h3>${t.name}</h3><p>${t.text}</p>${spotted}</div>
      </li>`;
    }).join("")}
  </ul>`;
}

function allItems() {
  return stops.flatMap((stop) => (stop.lookFor?.items || []).map((item) => ({ stop, item })));
}

function viewStop(id) {
  const i = idx[id];
  const s = stops[i];
  const prev = stops[i - 1];
  const next = stops[i + 1];
  const part = partByN[s.part];
  const sched = schedule();
  const t = sched.at(s);
  const arrived = !!state.arrivals[s.id];
  const skipped = !!state.skipped[s.id];
  const booking = sched.booking(s);
  const alerts = [...bookingWarnings(sched, i), ...alertsFor(s, t.kind === "arrived" ? null : t.ts)];
  const items = s.lookFor?.items || [];
  const got = items.filter((it) => state.checked[it.id]).length;
  state.lastStop = s.id;
  save();

  const timeChip = (() => {
    if (t.kind === "arrived") return `<li class="time">${icon("check")}Arrived ${fmt(t.ts)}</li>`;
    if (t.kind === "skipped") return `<li class="time"><small>Skipped</small></li>`;
    const label = t.kind === "forecast" ? "Expected" : "Suggested";
    return `<li class="time ${sched.live && sched.delta >= 15 ? "behind" : ""}">${icon("clock")}<small>${label}</small> ${fmt(t.ts)}</li>`;
  })();

  const from = prev ? prev.title : meta.start.name;
  const showWalk = !s.leg && s.walkLink !== false;
  const nextKept = stops.slice(i + 1).find((x) => !state.skipped[x.id]);

  return `
  ${topbar("stop")}
  ${progressStrip(s.id)}
  <main class="has-bar" data-swipe>
    <article class="stop">
      ${figure(s.id, { cls: "bleed lead", eager: true })}
      <header class="stop-head">
        <p class="eyebrow">Part ${roman(s.part)} · ${part.title}</p>
        ${isBreak(s) ? `<div class="stop-num"><span class="of">Break</span></div>` : `<div class="stop-num"><span class="n">${pad(num[s.id])}</span><span class="of">/ ${numbered.length}</span></div>`}
        <h1>${s.title}</h1>
        ${s.tagline ? `<p class="tagline">${s.tagline}</p>` : ""}
        <ul class="meta" data-live>
          <li>${icon("clock")}${s.duration}</li>
          ${timeChip}
          ${s.grid ? `<li title="Grid square on the official map">${icon("grid")}${s.grid}</li>` : ""}
          ${accessLabel[s.access] ? `<li>${accessLabel[s.access]}</li>` : ""}
          ${s.optional ? `<li><small>Optional</small></li>` : ""}
        </ul>
        <div data-live>${alertList(alerts)}</div>
        ${bookingCard(s, booking)}
        ${arrived ? "" : `<div class="skip-row">${skipped ? `<span>Skipped: times don't include it.</span>` : ""}<button type="button" class="btn quiet" data-act="skip">${skipped ? "Undo skip" : `${icon("skip")}Skip this ${isBreak(s) ? "break" : "stop"}`}</button></div>`}
      </header>

      ${s.highlight ? `<p class="highlight">${s.highlight}</p>` : ""}

      ${s.leg ? legCard(s.leg) : ""}

      ${s.getThere ? `<details class="block" ${arrived ? "" : "open"}>
        <summary><span>Getting there <span class="from">from ${from}</span></span>${icon("chev", 'class="chev"')}</summary>
        <div class="inner card directions">
          ${paras(s.getThere)}
          <div class="linkrow">
            <a href="#/map/${s.id}">${icon("pin", 'width="18" height="18"')}Show on map</a>
            ${showWalk ? walkLink(s.coords) : ""}
          </div>
        </div>
      </details>` : ""}

      ${s.onArrival ? `<section class="block"><h2>When you arrive</h2>${paras(s.onArrival)}</section>` : ""}

      ${s.levels ? `<section class="block"><h2>Level by level</h2>
        <ul class="levels">${s.levels.map((l) => `<li><span class="lv">${l.level}</span><span class="lt">${l.text}</span></li>`).join("")}</ul>
      </section>` : ""}

      ${items.length ? `<section class="block">
        <h2>${s.lookFor.label} · <span class="count-pill" data-count>${got}/${items.length}</span></h2>
        <ul class="checklist">
          ${items.map((it) => `<li><label class="${photoFor(s.id, it.id) ? "has-thumb" : ""}">
            <input type="checkbox" data-item="${it.id}" ${state.checked[it.id] ? "checked" : ""}>
            <span class="box">${icon("check")}</span>
            <span class="txt"><span class="t">${it.text}</span>
              ${it.themes?.length ? `<span class="chips">${it.themes.map((th) => `<button type="button" class="chip" data-theme="${th}">${icon(themeById[th].icon)}${themeById[th].short}</button>`).join("")}</span>` : ""}
            </span>
            ${thumb(`${s.id}--${it.id}`)}
          </label></li>`).join("")}
        </ul>
      </section>` : ""}

      ${s.tip ? `<section class="block"><div class="card tip">${icon("camera")}<div><b>${s.tip.label}</b>${s.tip.text}</div></div></section>` : ""}

      ${s.context ? `<section class="block"><h2>Background</h2>${paras(s.context)}</section>` : ""}

      ${s.practical ? `<section class="block"><h2>Practical</h2>${paras(s.practical)}</section>` : ""}

      ${s.nearby ? `<section class="block"><h2>Also here</h2>
        <ul class="nearby">${s.nearby.map((n) => `<li><b>${n.title}</b><span>${n.text}</span></li>`).join("")}</ul>
      </section>` : ""}

      ${s.sources ? `<div class="linkrow">${s.sources.map((x) => `<a href="${x.url}" target="_blank" rel="noopener">${x.label} ↗</a>`).join("")}</div>` : ""}

      ${nextKept
        ? `<a class="next-card ${photos[nextKept.id] ? "has-img" : ""}" href="#/stop/${nextKept.id}">${photos[nextKept.id] ? `<img src="${photos[nextKept.id].src}" alt="" loading="lazy" decoding="async">` : ""}<span><small>Next · ${isBreak(nextKept) ? "Break" : `Stop ${num[nextKept.id]}`}</small><b>${nextKept.title}</b><span class="t">${nextKept.duration}${nextKept.optional ? " · optional" : ""}</span></span>${icon("next")}</a>`
        : `<a class="next-card" href="#/finish"><span><small>Last stop done</small><b>${config.finish.nextTitle}</b>${config.finish.nextText ? `<span class="t">${config.finish.nextText}</span>` : ""}</span>${icon("next")}</a>`}

      ${reportLine(label(s), `stop/${s.id}/`)}
    </article>
  </main>

  <nav class="bar" aria-label="Stop navigation">
    <a class="nav" href="${prev ? `#/stop/${prev.id}` : "#/"}" aria-label="${prev ? `Previous stop: ${prev.title}` : "Back to start"}">${icon("back")}</a>
    ${arrived
      ? `<button class="btn here done" type="button" data-act="here">${icon("check")}Arrived ${fmt(state.arrivals[s.id])} <span class="undo">undo</span></button>`
      : `<button class="btn primary here" type="button" data-act="here">${icon("pin")}I'm here</button>`}
    <a class="nav" href="${next ? `#/stop/${next.id}` : "#/finish"}" aria-label="${next ? `Next stop: ${next.title}` : "Finish"}">${icon("next")}</a>
  </nav>`;
}

function bookingCard(s, b) {
  if (!s.booking) return "";
  const chosen = state.bookings[s.id] || s.booking.time;
  return `<div class="card booking">
    <label for="slot">Your booked time</label>
    <input type="time" id="slot" data-slot="${s.id}" value="${chosen}">
    <p data-live>${b ? `${s.booking.arriveEarly ? `Arrive ${s.booking.arriveEarly} min early. ` : ""}${idx[s.id] ? `Leave the stop before by <strong>${fmt(b.leaveBy)}</strong>.` : ""}${b.spare >= 5 ? ` About ${duration(b.spare)} to spare.` : ""}` : ""}</p>
    ${s.booking.url ? `<div class="linkrow"><a href="${s.booking.url}" target="_blank" rel="noopener">${s.booking.label || "Book"} ↗</a></div>` : ""}
  </div>`;
}

const MODES = { tube: "Tube", dlr: "DLR", overground: "Overground", train: "Train", bus: "Bus", ferry: "Ferry" };

function legCard(leg) {
  return `<section class="block"><div class="card leg">
    <h2>${icon("transit")}${MODES[leg.mode] ?? leg.mode} · about ${duration(leg.minutes)}</h2>
    ${leg.steps ? `<ol>${leg.steps.map((x) => `<li>${x}</li>`).join("")}</ol>` : ""}
    ${leg.ifDisrupted ? `<h3>If it's disrupted</h3>${paras(leg.ifDisrupted)}` : ""}
    ${leg.link ? `<div class="linkrow"><a href="${leg.link.url}" target="_blank" rel="noopener">${leg.link.label} ↗</a></div>` : ""}
  </div></section>`;
}

function viewRoute() {
  const sched = schedule();
  const cur = state.lastStop;
  let summary;
  if (sched.live) {
    summary = `<div class="card summary">
      <div class="big ${sched.delta >= 15 ? "behind" : ""}">${deltaText(sched.delta)}</div>
      <p>Started ${fmt(sched.startedAt)} · ${numbered.filter((s) => state.arrivals[s.id]).length} of ${numbered.length} stops · expected to finish around ${fmt(sched.finishAt)}</p>
    </div>`;
  } else {
    summary = `<div class="card summary">
      <div class="big">Suggested times assume a ${meta.plannedStart} start</div>
      <p>Tap <strong>I'm here</strong> at each stop and the times below adjust to your pace.</p>
    </div>`;
  }

  const row = (s) => {
    const t = sched.at(s);
    const alerts = alertsFor(s, t.kind === "arrived" ? null : t.ts).filter((a) => a.level === "warn");
    const cls = [t.kind === "arrived" ? "done" : "", t.kind === "skipped" ? "skipped" : "", s.id === cur ? "current" : ""].join(" ");
    const timeLabel = { arrived: "arrived", forecast: "expected", suggested: "suggested", skipped: "skipped" }[t.kind];
    return `<li><a class="row ${cls}" href="#/stop/${s.id}">
      <span class="dot">${isBreak(s) ? icon("cup") : num[s.id]}</span>
      <span><b>${s.title}</b><small>${s.leg ? `${MODES[s.leg.mode] ?? s.leg.mode} first · ` : ""}${s.tagline ? `${s.tagline} · ` : ""}${s.duration}</small>
        ${alerts.length || s.optional || accessLabel[s.access] || s.booking || state.skipped[s.id]
          ? `<span class="badges">${alerts.map((a) => `<span class="badge warn">${a.closed ? "Closed today" : "Check times"}</span>`).join("")}${state.skipped[s.id] ? '<span class="badge">Skipped</span>' : ""}${s.booking ? `<span class="badge ${(sched.booking(s)?.risk ?? "ok") === "ok" ? "accent" : "warn"}">Booked ${state.bookings[s.id] || s.booking.time}</span>` : ""}${s.optional ? '<span class="badge">Optional</span>' : ""}${accessLabel[s.access] ? `<span class="badge">${accessLabel[s.access]}</span>` : ""}</span>`
          : ""}
      </span>
      <span class="time">${t.ts ? `<b>${fmt(t.ts)}</b>` : "<b>–</b>"}<small>${timeLabel}</small></span>
    </a></li>`;
  };

  return `
  ${topbar("route")}
  ${progressStrip(cur)}
  <main>
    <header class="page-head">
      <p class="eyebrow">${meta.start.short} → ${meta.finish.short}</p>
      <h1>Route</h1>
      <div data-live>${summary}${alertList(bookingWarnings(sched))}</div>
    </header>
    ${parts.map((p) => `
      <section class="route-part">
        <h2><span class="roman" aria-hidden="true">${roman(p.n)}</span>${p.title}</h2>
        <p>${p.blurb}</p>
        <ol class="rows" data-live>${stops.filter((s) => s.part === p.n).map(row).join("")}</ol>
      </section>`).join("")}
    <section class="route-part">
      <ol class="rows" data-live><li><a class="row endpoint" href="#/finish">
        <span class="dot">END</span>
        <span><b>${meta.finish.name}</b><small>${meta.finishWalk}</small></span>
        <span class="time"><b>${fmt(sched.finishAt)}</b><small>${sched.live ? "expected" : "suggested"}</small></span>
      </a></li></ol>
    </section>
    ${shortOnTime.length ? `<section class="route-part"><h2>Short of time, or raining?</h2>${paras(shortOnTime)}</section>` : ""}
    <div class="danger-zone">
      <button class="btn block quiet" type="button" data-act="reset">Start a new visit</button>
      <p>Clears arrival times, skips and ticked details on this phone.</p>
    </div>
  </main>`;
}

function viewMap(focusId) {
  return `
  ${topbar("map")}
  ${progressStrip(state.lastStop)}
  <main class="full">
    <h1 class="visually-hidden">Map of the tour</h1>
    <div class="map-wrap">
      <div id="map" role="application" aria-label="Map of the tour stops"></div>
      <div class="map-ui">
        ${parts.length > 1 ? parts.map((p) => `<button type="button" data-fit="${p.n}" aria-label="Zoom to part ${p.n}: ${esc(p.title)}">Part ${roman(p.n)}</button>`).join("") : ""}
        <button type="button" data-fit="all">Whole route</button>
        <button type="button" data-act="locate">${icon("locate")}Where am I?</button>
      </div>
      <p class="map-status" id="map-status" role="status" hidden></p>
      <p class="map-note">${config.map.note}${officialMap ? ` <a href="${officialMap.url}" target="_blank" rel="noopener">${officialMap.label} ↗</a>` : ""}</p>
    </div>
  </main>`;
}

function viewFinish() {
  const sched = schedule();
  const all = allItems();
  const got = all.filter((x) => state.checked[x.item.id]).length;
  // Once you've reached the last stop, stop the clock at the moment you first open this page.
  const lastKept = stops.findLast((s) => !state.skipped[s.id]);
  if (sched.live && lastKept && state.arrivals[lastKept.id] && !state.finishedAt) {
    state.finishedAt = Date.now();
    save();
  }
  const finished = Boolean(state.finishedAt);
  const stats = sched.live
    ? `<div class="stats" data-live>
        <div class="card"><b>${numbered.filter((s) => state.arrivals[s.id]).length}</b><span>Stop${numbered.filter((s) => state.arrivals[s.id]).length === 1 ? "" : "s"}</span></div>
        <div class="card"><b>${got}</b><span>Details</span></div>
        <div class="card"><b>${duration(((state.finishedAt || Date.now()) - sched.startedAt) / MIN).replace(" min", "m").replace(" h ", "h ")}</b><span>${finished ? "Total time" : "So far"}</span></div>
      </div>`
    : "";

  return `
  ${topbar("finish")}
  ${progressStrip(null)}
  <main>
    <header class="page-head">
      <p class="eyebrow">${config.finish.eyebrow}</p>
      <h1>${config.finish.heading}</h1>
    </header>
    <section class="block">
      <div class="card directions">
        ${paras(finish.getThere)}
        <p>${meta.finishWalk}.</p>
        <div class="linkrow">
          <a href="#/map/finish">${icon("pin", 'width="18" height="18"')}Show on map</a>
          ${walkLink(meta.finish.coords)}
        </div>
      </div>
    </section>

    ${stats ? `<section class="block"><h2>Your visit</h2>${stats}</section>` : ""}

    ${themes.length ? `<section class="block">
      <h2>What you spotted</h2>
      ${themeList(true)}
      <p style="margin-top:12px">${themesOutro}</p>
    </section>` : ""}

    ${finish.extensions ? `<section class="block">
      <h2>${finish.extensions.title}</h2>
      <p>${finish.extensions.intro}</p>
      <ul class="ext">
        ${finish.extensions.items.map((e) => `<li class="card">
          <h3>${e.name}<span>${e.distance}</span></h3>
          <p>${e.text}</p>
          <div class="linkrow">${walkLink(e.coords, "Directions", e.mode)}</div>
        </li>`).join("")}
      </ul>
      ${finish.extensions.outro ? `<p style="margin-top:12px">${finish.extensions.outro}</p>` : ""}
    </section>` : ""}

    ${reportLine("Finish")}

    <div class="danger-zone">
      <button class="btn block quiet" type="button" data-act="reset">Start a new visit</button>
      <p>Clears arrival times, skips and ticked details on this phone.</p>
    </div>
  </main>`;
}

/* ───────────────────────── Overlays: themes sheet, photo viewer ───────────────────────── */

/* One overlay at a time (themes sheet or photo viewer). It gets its own history
   entry, so the phone's back button/gesture closes it instead of leaving the stop. */
let overlayReturnFocus = null;

function openOverlay(innerHtml, cls) {
  const had = document.getElementById("overlay");
  if (had) had.remove();
  else {
    overlayReturnFocus = document.activeElement;
    history.pushState({ overlay: true }, "");
  }
  const wrap = document.createElement("div");
  wrap.id = "overlay";
  wrap.className = cls;
  wrap.innerHTML = `<div class="sheet-backdrop" data-act="close-overlay"></div>${innerHtml}`;
  document.body.appendChild(wrap);
  document.body.style.overflow = "hidden";
  app.inert = true; // keeps focus and screen readers inside the dialog
  wrap.querySelector(".icon-btn")?.focus({ preventScroll: true });
  return wrap;
}

function closeOverlay(silent) {
  const el = document.getElementById("overlay");
  if (!el) return;
  el.remove();
  app.inert = false;
  document.body.style.overflow = "";
  overlayReturnFocus?.focus?.({ preventScroll: true });
  overlayReturnFocus = null;
  if (!silent && history.state?.overlay) history.back();
}

function openThemes(focusId) {
  const wrap = openOverlay(`
    <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <header class="sheet-head">
        <h2 id="sheet-title">Look for</h2>
        <button class="icon-btn" type="button" data-act="close-overlay" aria-label="Close">${icon("close")}</button>
      </header>
      <p class="lede">${config.themes.sheetLede}</p>
      ${themeList(true, focusId)}
      <p class="lede" style="margin-top:14px">${themesOutro}</p>
    </section>`, "sheet-wrap");
  const target = focusId && wrap.querySelector(`#theme-${focusId}`);
  if (target) target.scrollIntoView({ block: "center" });
}

/* ───────────────────────── Map ───────────────────────── */

function mountMap(focusId) {
  if (!window.L) {
    document.getElementById("map").innerHTML = '<p style="padding:20px">The map could not load. Check your connection and reopen this page.</p>';
    return;
  }
  const L = window.L;
  map = L.map("map", { zoomControl: false, tap: true });
  L.control.zoom({ position: "bottomright" }).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    className: "osm-tiles",
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);

  // Walking lines are dashed orange; rides are dotted and darker.
  const path = [{ coords: meta.start.coords }, ...stops, { coords: meta.finish.coords }];
  for (let k = 1; k < path.length; k++) {
    const leg = path[k].leg;
    const line = L.polyline([path[k - 1].coords, path[k].coords], leg
      ? { color: "#1f4e8c", weight: 4, opacity: 0.85, dashArray: "1 10" }
      : { color: config.accent.light, weight: 3, opacity: 0.8, dashArray: "4 8" }).addTo(map);
    if (leg) line.bindTooltip(MODES[leg.mode] ?? leg.mode, { permanent: true, direction: "center", className: "leg-label" });
  }

  const markers = {};
  const endpoint = (pt, label, id) => {
    markers[id] = L.marker(pt.coords, {
      icon: L.divIcon({ className: "pin-wrap", html: `<div class="pin end">${label}</div>`, iconSize: [44, 44], iconAnchor: [22, 22] }),
      keyboard: true, title: pt.name,
    }).addTo(map).bindPopup(`<b>${pt.name}</b>${id === "finish" ? `<a class="go" href="#/finish">Finishing notes →</a>` : "Start of the tour"}`);
  };
  endpoint(meta.start, "START", "start");
  endpoint(meta.finish, "END", "finish");

  const currentId = focusId || state.lastStop;
  const pinText = (s) => (isBreak(s) ? icon("cup", 'width="16" height="16"') : num[s.id]);
  stops.forEach((s) => {
    const cls = [state.arrivals[s.id] ? "done" : "", state.skipped[s.id] ? "skipped" : "", s.id === currentId ? "current" : ""].join(" ");
    markers[s.id] = L.marker(s.coords, {
      icon: L.divIcon({ className: "pin-wrap", html: `<div class="pin ${cls}">${pinText(s)}</div>`, iconSize: [44, 44], iconAnchor: [22, 22] }),
      keyboard: true, title: label(s), zIndexOffset: cls.includes("current") ? 1000 : 0,
    }).bindPopup(`${photos[s.id] ? `<img class="pop-img" src="${photos[s.id].src}" alt="" loading="lazy">` : ""}<b>${label(s)}</b>${s.tagline ?? ""}${s.grid ? ` · grid ${s.grid}` : ""}<br><a class="go" href="#/stop/${s.id}">Open stop →</a>`);
  });

  /* Stops that would overlap at the current zoom (some are only metres apart)
     are drawn as one "12–16" bubble; tapping it zooms in until they separate. */
  const stopLayer = L.layerGroup().addTo(map);
  let groupSig = "";
  const groupLabel = (ix) => {
    const ns = ix.filter((i) => !isBreak(stops[i])).map((i) => num[stops[i].id]);
    if (!ns.length) return icon("cup", 'width="16" height="16"');
    if (ns.length === 1) return `${ns[0]}`;
    const contiguous = ns.every((n, k) => k === 0 || n === ns[k - 1] + 1);
    return contiguous ? `${ns[0]}–${ns.at(-1)}` : `${ns.length} stops`;
  };
  function regroup() {
    const z = map.getZoom();
    const pts = stops.map((s) => map.project(s.coords, z));
    const taken = new Set();
    const groups = [];
    stops.forEach((_, a) => {
      if (taken.has(a)) return;
      const g = [a];
      taken.add(a);
      stops.forEach((__, b) => { if (!taken.has(b) && pts[a].distanceTo(pts[b]) < 56) { taken.add(b); g.push(b); } });
      groups.push(g.sort((p, q) => p - q));
    });
    const sig = groups.map((g) => g.join(",")).join("|");
    if (sig === groupSig) return; // nothing changed, so leave any open popup alone
    groupSig = sig;
    stopLayer.clearLayers();
    groups.forEach((g) => {
      if (g.length === 1) { markers[stops[g[0]].id].addTo(stopLayer); return; }
      const cur = g.some((n) => stops[n].id === currentId);
      const done = g.every((n) => state.arrivals[stops[n].id]);
      const name = `${g.map((n) => label(stops[n])).join(", ")}: tap to zoom in`;
      const bounds = L.latLngBounds(g.map((n) => stops[n].coords));
      L.marker(bounds.getCenter(), {
        icon: L.divIcon({ className: "pin-wrap", html: `<div class="pin cluster ${done ? "done" : ""} ${cur ? "current" : ""}">${groupLabel(g)}</div>`, iconSize: [64, 44], iconAnchor: [32, 22] }),
        keyboard: true, title: name, zIndexOffset: cur ? 1000 : 0,
      }).on("click", () => map.setView(bounds.getCenter(), Math.min(map.getZoom() + 2, 19))).addTo(stopLayer);
    });
  }

  const boundsOf = (ns) => L.latLngBounds(stops.filter((s) => ns.includes(s.part)).map((s) => s.coords));
  const all = L.latLngBounds(path.map((p) => p.coords));
  const opening = config.map.opening ? boundsOf(config.map.opening) : all;
  /** "here": the previous, current and next stop, so the map opens where you are rather than on the whole city. */
  const nearHere = () => {
    const i = idx[state.lastStop];
    const pts = [stops[i - 1]?.coords ?? meta.start.coords, stops[i].coords, stops[i + 1]?.coords ?? meta.finish.coords];
    return L.latLngBounds(pts);
  };
  const fit = (which) => {
    // room for the part buttons above and the note below, so no end pin hides under them
    const clear = { paddingTopLeft: [30, 130], paddingBottomRight: [30, 90] };
    if (which === "here") map.fitBounds(nearHere(), { ...clear, maxZoom: 17 });
    else if (which === "all") map.fitBounds(all, clear);
    else if (which === "opening") map.fitBounds(opening, clear);
    else map.fitBounds(boundsOf([Number(which)]), { ...clear, maxZoom: 17 });
  };

  if (focusId && markers[focusId]) {
    map.setView(markers[focusId].getLatLng(), 18);
    regroup();
    markers[focusId].openPopup();
  } else {
    fit(state.lastStop && idx[state.lastStop] != null ? "here" : "opening");
    regroup();
  }
  map.on("zoomend", regroup);

  app.querySelectorAll("[data-fit]").forEach((b) => b.addEventListener("click", () => fit(b.dataset.fit)));
  app.querySelector('[data-act="locate"]').addEventListener("click", (e) => toggleLocate(e.currentTarget));
}

let statusTimer = null;
function mapStatus(text) {
  const el = document.getElementById("map-status");
  if (!el) return;
  clearTimeout(statusTimer);
  el.textContent = text;
  el.hidden = !text;
  if (text) statusTimer = setTimeout(() => { el.hidden = true; }, 10_000);
}

/** Says why location failed, using the error code. Only a timeout or lost signal blames the GPS. */
function locateError(err) {
  if (err?.code === 1) return "Location is blocked for this site. Allow it in your browser's site settings to see where you are.";
  if (err?.code === 3) return `Couldn't find you in time. ${config.map.gpsHint}`;
  return `Couldn't work out where you are. ${config.map.gpsHint}`;
}

function toggleLocate(btn) {
  const L = window.L;
  if (geoWatch != null) { stopLocate(); btn.classList.remove("on"); mapStatus(""); return; }
  if (!("geolocation" in navigator)) { mapStatus("Location isn't available on this device."); return; }
  mapStatus("");
  btn.classList.add("on");
  let me, ring, first = true;
  geoWatch = navigator.geolocation.watchPosition(
    (pos) => {
      if (!map) return;
      const ll = [pos.coords.latitude, pos.coords.longitude];
      mapStatus("");
      if (!me) {
        ring = L.circle(ll, { radius: pos.coords.accuracy, color: "#1d6cf2", weight: 1, fillOpacity: 0.12 }).addTo(map);
        me = L.marker(ll, { icon: L.divIcon({ className: "", html: '<div class="me-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), interactive: false }).addTo(map);
      } else { me.setLatLng(ll); ring.setLatLng(ll).setRadius(pos.coords.accuracy); }
      if (first) { map.setView(ll, Math.max(map.getZoom(), 17)); first = false; }
    },
    (err) => {
      mapStatus(locateError(err));
      if (err?.code === 1 || !me) { stopLocate(); btn.classList.remove("on"); } // keep tracking only if we already had a fix
    },
    { enableHighAccuracy: true, maximumAge: 5000 },
  );
}
function stopLocate() {
  if (geoWatch != null) navigator.geolocation.clearWatch(geoWatch);
  geoWatch = null;
}
function unmountMap() {
  stopLocate();
  if (map) { map.remove(); map = null; }
}

/* ───────────────────────── Router ───────────────────────── */

function renderView() {
  const [, view, arg] = (location.hash || "#/").split("/");
  if (view === "stop" && idx[arg] != null) return { html: viewStop(arg) };
  if (view === "route") return { html: viewRoute() };
  if (view === "map") return { html: viewMap(), after: () => mountMap(arg) };
  if (view === "finish") return { html: viewFinish() };
  return { html: viewHome() };
}

/**
 * Times move on while the app is open. Replace only the parts marked data-live, so scroll position,
 * open sections, a dialog, a half-typed booking time and "Tap again to undo" are all left alone.
 */
function refresh() {
  if (document.visibilityState !== "visible" || location.hash.startsWith("#/map")) return;
  const next = document.createElement("template");
  next.innerHTML = renderView().html;
  const fresh = next.content.querySelectorAll("[data-live]");
  const shown = app.querySelectorAll("[data-live]");
  if (fresh.length !== shown.length) return;
  shown.forEach((el, i) => {
    if (el.innerHTML === fresh[i].innerHTML) return;
    const focused = el.contains(document.activeElement) ? document.activeElement.getAttribute("href") : null;
    el.innerHTML = fresh[i].innerHTML;
    if (focused) el.querySelector(`[href="${focused}"]`)?.focus({ preventScroll: true });
  });
}
setInterval(refresh, 60_000);
document.addEventListener("visibilitychange", refresh);

let routed = false;
function route() {
  unmountMap();
  closeOverlay(true);
  const { html, after } = renderView();
  app.innerHTML = html;
  window.scrollTo(0, 0);
  const h1 = app.querySelector("h1");
  document.title = h1 && h1.textContent !== config.docTitle ? `${h1.textContent} · ${config.docTitle}` : config.homeTitle;
  // Move focus to the new page's heading so screen readers announce the change.
  if (h1 && routed) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
  routed = true;
  if (after) after();
}

/* ───────────────────────── Events ───────────────────────── */

app.addEventListener("change", (e) => {
  const slot = e.target.closest("[data-slot]");
  if (slot) {
    if (slot.value && slot.value !== stops[idx[slot.dataset.slot]].booking.time) state.bookings[slot.dataset.slot] = slot.value;
    else delete state.bookings[slot.dataset.slot];
    save();
    redraw();
    return;
  }
  const box = e.target.closest("[data-item]");
  if (!box) return;
  const id = box.dataset.item;
  if (box.checked) state.checked[id] = Date.now();
  else delete state.checked[id];
  save();
  const list = box.closest(".block");
  const counter = list?.querySelector("[data-count]");
  if (counter) {
    const boxes = list.querySelectorAll("[data-item]");
    counter.textContent = `${[...boxes].filter((b) => b.checked).length}/${boxes.length}`;
  }
});

document.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-theme]");
  if (chip) { e.preventDefault(); openThemes(chip.dataset.theme); return; }

  const photo = e.target.closest("[data-photo]");
  if (photo) { e.preventDefault(); openPhoto(photo.dataset.photo); return; }

  if (e.target.closest("[data-close-overlay]")) { closeOverlay(true); return; } // link navigates; hashchange re-renders

  const act = e.target.closest("[data-act]")?.dataset.act;
  if (!act) return;
  if (act === "themes") openThemes();
  else if (act === "close-overlay") closeOverlay();
  else if (act === "here") {
    const id = location.hash.split("/")[2];
    const btn = e.target.closest("[data-act]");
    if (state.arrivals[id]) {
      // Undoing needs a second tap, so a stray tap on this big button can't wipe a check-in.
      if (btn.dataset.confirm !== "1") { armUndo(btn); return; }
      delete state.arrivals[id];
      delete state.finishedAt; // reopening the walk restarts the clock
    } else {
      state.arrivals[id] = Date.now();
      delete state.skipped[id];
    }
    state.lastStop = id;
    save();
    const y = window.scrollY;
    route();
    window.scrollTo(0, state.arrivals[id] ? 0 : y);
  } else if (act === "skip") {
    const id = location.hash.split("/")[2];
    if (state.skipped[id]) delete state.skipped[id];
    else state.skipped[id] = Date.now();
    delete state.finishedAt;
    save();
    redraw();
  } else if (act === "reset") {
    if (confirm("Start a new visit? This clears arrival times and ticked details on this phone.")) {
      resetVisit();
      location.hash = "#/";
      route();
    }
  }
});

/** Re-renders the current screen without jumping to the top. */
function redraw() {
  const y = window.scrollY;
  route();
  window.scrollTo(0, y);
}

function armUndo(btn) {
  const original = btn.innerHTML;
  btn.dataset.confirm = "1";
  btn.classList.add("confirming");
  btn.textContent = "Tap again to undo";
  setTimeout(() => {
    if (!btn.isConnected || btn.dataset.confirm !== "1") return;
    delete btn.dataset.confirm;
    btn.classList.remove("confirming");
    btn.innerHTML = original;
  }, 4000);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.getElementById("overlay")) closeOverlay();
});

window.addEventListener("popstate", () => {
  if (document.getElementById("overlay") && !history.state?.overlay) closeOverlay(true);
});

window.addEventListener("hashchange", () => { route(); trackView(); });

/* Anonymous visit counts (Vercel Web Analytics: no cookies, no personal data).
   Its automatic tracking ignores #/ routes, so each screen is reported as a virtual page. */
let lastViewed = null;
function trackView() {
  const [, view, arg] = (location.hash || "#/").split("/");
  const path = view === "stop" && idx[arg] != null ? `/stop/${arg}`
    : ["route", "map", "finish"].includes(view) ? `/${view}` : "/";
  if (path === lastViewed) return;
  lastViewed = path;
  window.va?.("pageview", { path });
}

/* Swipe left/right between stops. */
let touch = null;
app.addEventListener("touchstart", (e) => {
  if (!e.target.closest("[data-swipe]") || e.touches.length !== 1) { touch = null; return; }
  touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
}, { passive: true });
app.addEventListener("touchend", (e) => {
  if (!touch) return;
  const dx = e.changedTouches[0].clientX - touch.x;
  const dy = e.changedTouches[0].clientY - touch.y;
  const fast = Date.now() - touch.t < 600;
  touch = null;
  if (!fast || Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
  const nav = document.querySelectorAll(".bar .nav");
  const target = dx < 0 ? nav[1] : nav[0];
  if (target) location.hash = target.getAttribute("href");
}, { passive: true });

/* ───────────────────────── Boot ───────────────────────── */

if ("scrollRestoration" in history) history.scrollRestoration = "manual"; // each view opens at its top
route();
trackView();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}
