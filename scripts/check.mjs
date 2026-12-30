// Checks content/ and config. Run: npm run check
// Exits non-zero with a list of problems, so it can also run in CI.

import { readFileSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
import * as tour from "../content/tour.js";
import { photos } from "../content/photos.js";
import { config } from "../content/config.js";
import { parseHours } from "../lib/hours.js";
import { schedule, todayAt } from "../lib/schedule.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);

const { meta, stops, parts, beforeYouGo, finish } = tour;
const themes = tour.themes ?? [];
const numbered = stops.filter((s) => s.kind !== "break");

const ACCESS = new Set(["outdoor", "free", "ticketed", "booking", "exterior"]);
const themeIds = new Set(themes.map((t) => t.id));
const partNs = new Set(parts.map((p) => p.n));
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutes = (n) => Number.isInteger(n) && n >= 0;

const [[south, west], [north, east]] = config.map.bounds;
const inBounds = (c) => Array.isArray(c) && c.length === 2 && c[0] >= south && c[0] <= north && c[1] >= west && c[1] <= east;
const coords = (where, c) => inBounds(c) || fail(where, `coords ${JSON.stringify(c)} are outside config.map.bounds`);

// Config
if (!/^https:\/\/[^/]+$/.test(config.site) || /change-me/i.test(config.site) || (!config.sample && /\.example$|example\.com/.test(config.site))) {
  fail("config.site", `"${config.site}" is not a real address (https://…, no trailing slash)`);
}
if (!/^[^@\s]+@[^@\s]+\.[a-z]+$/.test(config.reportEmail ?? "") || (!config.sample && /@example\./.test(config.reportEmail))) {
  fail("config.reportEmail", `"${config.reportEmail}" is not a real address (problem reports go there)`);
}
if (!/^[a-z0-9-]+$/.test(config.slug)) fail("config.slug", "must be lowercase-kebab");
if (config.port === 4173) fail("config.port", "4173 belongs to the first tour");

// Accent contrast in light mode (white text on it).
const channel = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex) => [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255))
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
if (1.05 / (luminance(config.accent.light) + 0.05) < 4.5) fail("config.accent.light", "white text on it is below 4.5:1");

if (!HHMM.test(meta.plannedStart)) fail("meta", `plannedStart "${meta.plannedStart}" is not HH:MM`);
for (const end of ["start", "finish"]) {
  coords(`meta.${end}`, meta[end].coords);
  if (!meta[end].short) fail(`meta.${end}`, "needs `short` (used in headings)");
}
if (!minutes(finish.travel)) fail("finish", "travel (minutes of the final walk) is missing");
for (const e of finish.extensions?.items ?? []) coords(`extension ${e.name}`, e.coords);

const ids = new Set();
const itemIds = new Set();
let lastPart = 0;

stops.forEach((s, i) => {
  const at = `stop ${i + 1} (${s.id ?? "no id"})`;
  for (const f of ["id", "part", "title", "duration", "coords", "access"]) {
    if (s[f] == null || s[f] === "") fail(at, `missing ${f}`);
  }
  if (s.kind && s.kind !== "break") fail(at, `unknown kind "${s.kind}"`);
  if (ids.has(s.id)) fail(at, "duplicate id");
  ids.add(s.id);
  if (s.id && !/^[a-z0-9-]+$/.test(s.id)) fail(at, "id must be lowercase-kebab (it appears in URLs)");
  if (!partNs.has(s.part)) fail(at, `unknown part ${s.part}`);
  if (s.part < lastPart) fail(at, "parts are out of order");
  lastPart = s.part;
  if (!minutes(s.stay)) fail(at, "stay (minutes there) must be a whole number");
  if (i > 0 && !minutes(s.leg ? s.leg.minutes : s.travel)) fail(at, "needs travel, or leg.minutes (from the previous stop)");
  if (s.leg && s.travel != null) fail(at, "has both leg and travel; leg.minutes replaces travel");
  if (s.leg && (!s.leg.mode || !s.leg.steps?.length)) fail(at, "leg needs mode and steps");
  if (!s.leg && !s.getThere?.length) fail(at, "needs getThere or a leg");
  coords(at, s.coords);
  if (!ACCESS.has(s.access)) fail(at, `access "${s.access}" must be one of ${[...ACCESS].join(", ")}`);

  if (s.booking) {
    if (!HHMM.test(s.booking.time)) fail(at, `booking.time "${s.booking.time}" is not HH:MM`);
    if (s.booking.url && !/^https:\/\//.test(s.booking.url)) fail(at, "booking.url must be https");
  }
  try { parseHours(s.hours); } catch (e) { fail(at, `hours: ${e.message}`); }
  if (s.season && ![s.season.from, s.season.to].every((d) => /^\d\d-\d\d$/.test(d))) fail(at, "season needs from and to as MM-DD");
  for (const c of s.closures ?? []) {
    if (![c.to, c.from ?? c.to].every((d) => /^\d{4}-\d\d-\d\d$/.test(d))) fail(at, "closure dates must be YYYY-MM-DD");
    else if (c.from > c.to) fail(at, "a closure ends before it starts");
  }

  for (const it of s.lookFor?.items || []) {
    if (!it.id || itemIds.has(it.id)) fail(at, `look-for item id "${it.id}" missing or duplicated (ids keep ticks saved)`);
    itemIds.add(it.id);
    if (!it.text) fail(at, `item ${it.id} has no text`);
    for (const th of it.themes || []) if (!themeIds.has(th)) fail(at, `item ${it.id} uses unknown theme "${th}"`);
  }
  if (s.lookFor && !s.lookFor.label) fail(at, "lookFor needs a label");
  for (const src of s.sources || []) if (!/^https:\/\//.test(src.url)) fail(at, `source URL must be https: ${src.url}`);
});

for (const b of beforeYouGo) if (!b.id || !b.title || !b.text) fail(`beforeYouGo ${b.id}`, "needs id, title and text");

// Themes: each has an icon the app can draw, and is illustrated somewhere.
const app = readFileSync(join(root, "app.js"), "utf8");
const icons = new Set([...app.slice(app.indexOf("const I = {"), app.indexOf("const icon =")).matchAll(/^  (\w+):/gm)].map((m) => m[1]));
for (const t of themes) {
  if (!icons.has(t.icon)) fail(`theme ${t.id}`, `icon "${t.icon}" is not one of: ${[...icons].join(", ")}`);
  if (!stops.some((s) => s.lookFor?.items.some((it) => it.themes?.includes(t.id)))) fail(`theme ${t.id}`, "no look-for items are tagged with it");
}
if (themes.length && !(config.themes.lede && config.themes.sheetLede)) fail("config.themes", "needs lede and sheetLede");

// Timings: each booking is reachable, and the stated duration matches the sum.
if (!problems.length) {
  const plan = schedule(stops, { plannedStart: meta.plannedStart, finishTravel: finish.travel }, { arrivals: {} });
  for (const s of stops.filter((x) => x.booking)) {
    const arrive = plan.at(s).ts + (s.booking.arriveEarly || 0) * 60_000;
    if (arrive > todayAt(s.booking.time, Date.now())) fail(s.id, `booked for ${s.booking.time}, earlier than the plan gets you there`);
  }
  const total = Math.round((plan.finishAt - todayAt(meta.plannedStart, Date.now())) / 60_000);
  const stated = statedMinutes(meta.facts.find((f) => f.label === "Duration")?.value);
  const hm = (m) => `${Math.floor(m / 60)} h ${m % 60} min`;
  if (!stated) fail("meta.facts", "needs a Duration such as \"About 5 hours 25 minutes\" or \"5–6½ hours\"");
  else if (total < stated[0] - 15 || total > stated[1] + 15) fail("meta.facts", `Duration doesn't match the timings, which add up to ${hm(total)}`);
}

function statedMinutes(text) {
  if (!text) return null;
  const head = text.split(/,|including/)[0];
  const n = (v) => Number(v.replace("½", "")) + (v.includes("½") ? 0.5 : 0);
  const range = head.match(/(\d+½?)\s*[–-]\s*(\d+½?)\s*hours?/);
  if (range) return [n(range[1]) * 60, n(range[2]) * 60];
  const single = head.match(/(\d+½?)\s*hours?(?:\s*(\d+)\s*min)?/);
  if (!single) return null;
  const m = n(single[1]) * 60 + Number(single[2] || 0);
  return [m, m];
}

// Counts written in the tour-level prose must match the data.
const WORDS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(" ");
const counts = { stop: numbered.length, part: parts.length, theme: themes.length, aspect: themes.length, thing: themes.length };
const prose = JSON.stringify([meta, parts, tour.themesOutro, config.description, config.summary, config.llmsSummary, config.themes]);
for (const [all, n, noun] of prose.matchAll(new RegExp(`\\b(\\d+|${WORDS.join("|")})[ -](stop|part|theme|aspect|thing)s?\\b(?![ -]of)`, "gi"))) {
  const said = /\d/.test(n) ? Number(n) : WORDS.indexOf(n.toLowerCase());
  if (said > 1 && said !== counts[noun.toLowerCase()]) fail("prose", `"${all}" but the data has ${counts[noun.toLowerCase()]}`);
}

// Nothing left over from the tour the template was made from.
const LEFTOVERS = ["barbican", "farringdon", "highwalk", "estate", "conservatory"].filter((w) => !config.allowWords?.includes(w));
if (LEFTOVERS.length) {
  const pattern = new RegExp(`\\b(${LEFTOVERS.join("|")})`, "i");
  const skip = new Set([".git", ".photo-work", ".tour-work", ".vercel", "node_modules", "vendor", "LICENSE", "check.mjs"]);
  const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    skip.has(d.name) && !(d.name === "LICENSE" && dir !== root) ? [] : d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]);
  for (const file of walk(root).filter((f) => /\.(js|mjs|json|html|css|md|txt|py|xml|svg|webmanifest)$|LICENSE$/.test(f))) {
    readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      const hit = line.match(pattern);
      if (hit) fail(`${relative(root, file)}:${i + 1}`, `leftover wording "${hit[0]}" (add it to config.allowWords if it belongs)`);
    });
  }
}

// Photos: every one must attach to something, exist on disk, and carry a usable credit.
const FREE_LICENCE = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$/;
const stopById = Object.fromEntries(stops.map((s) => [s.id, s]));
for (const [key, p] of Object.entries(photos)) {
  const at = `photo "${key}"`;
  const [stopId, itemId] = key.split("--");
  if (key !== "hero") {
    if (!stopById[stopId]) fail(at, `no stop with id "${stopId}"`);
    else if (itemId && !stopById[stopId].lookFor?.items.some((it) => it.id === itemId)) fail(at, `stop "${stopId}" has no look-for item "${itemId}"`);
  }
  if (!p.src || !existsSync(join(root, p.src))) fail(at, `image file ${p.src} not found`);
  if (!(p.w > 0 && p.h > 0)) fail(at, "needs w and h (prevents the page jumping while it loads)");
  if (p.w % 2 || p.h % 2) fail(at, `${p.w}x${p.h}: odd dimensions; Chrome may not paint this AVIF`);
  if (!p.alt || p.alt.length < 15 || /^TODO/i.test(p.alt)) fail(at, "needs a descriptive alt text");
  if (!p.author) fail(at, "missing author (licence requires credit)");
  if (!FREE_LICENCE.test(p.license || "")) fail(at, `licence "${p.license}" isn't one we can use`);
  if (!/^CC0|Public domain/.test(p.license) && !/^https?:\/\/creativecommons\.org\//.test(p.licenseUrl || "")) fail(at, "missing licenseUrl");
  if (!/^https:\/\//.test(p.source || "")) fail(at, "missing source URL");
}
// Firefox can't show AVIFs stored as a grid of tiles (which `sips` writes).
for (const [key, p] of Object.entries(photos)) {
  if (!p.src || !existsSync(join(root, p.src))) continue;
  const bytes = readFileSync(join(root, p.src), "latin1");
  // An "infe" box declares each item's type, after a 2-byte (v2) or 4-byte (v3) id.
  if (/infe(\x02[\s\S]{7}|\x03[\s\S]{9})grid/.test(bytes)) fail(`photo "${key}"`, "tiled (grid) AVIF, which Firefox can't show: re-encode it as in the README");
}
if (problems.length) {
  console.error(`✗ ${problems.length} problem(s):\n  ` + problems.join("\n  "));
  process.exit(1);
}
const items = stops.reduce((n, s) => n + (s.lookFor?.items.length || 0), 0);
console.log(`✓ ${numbered.length} stops, ${items} look-for items, ${themes.length} themes, ${Object.keys(photos).length} photos, all good.`);
