// Opening rules: days and hours, seasons and dated closures. Pure functions, no DOM.
//   hours     { "tue-sun": "11:00-19:00", sat: "10:00-13:00, 14:00-17:00" }  a missing day is closed;
//             "open" means open that day with no set times. Leave `hours` out if there's no limit.
//   season    { from: "03-01", to: "11-30" }  month-day, may wrap over New Year
//   closures  [{ from: "2026-12-01", to: "2027-03-04", reason }]  `from` is optional;
//             `message` replaces the whole "Closed until …" line while the closure is on
//   hoursNote a sentence always shown with the stop
//   outside   minutes spent outside before going in, so arriving that early isn't flagged

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export const parseHM = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const minutesOf = (ts) => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); };
const pad = (n) => String(n).padStart(2, "0");
export const clock = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const RANGE = /^([01]\d|2[0-3]):[0-5]\d-(([01]\d|2[0-3]):[0-5]\d|24:00)$/;

/** Seven entries, Sunday first: null if closed, [] if open at any time, else [[from, to]] in minutes. */
export function parseHours(hours) {
  if (!hours) return null;
  const week = Array(7).fill(null);
  for (const [key, value] of Object.entries(hours)) {
    const [a, b = a] = key === "daily" ? ["sun", "sat"] : key.split("-");
    const from = DAY_KEYS.indexOf(a), to = DAY_KEYS.indexOf(b);
    if (from < 0 || to < 0) throw new Error(`unknown day "${key}"`);
    const times = value === "open" ? [] : value.split(",").map((part) => {
      const r = part.trim();
      if (!RANGE.test(r)) throw new Error(`"${r}" is not HH:MM-HH:MM`);
      const [o, c] = r.split("-").map(parseHM);
      if (c <= o) throw new Error(`"${r}" ends before it starts`);
      return [o, c];
    });
    for (let d = from, n = 0; n < 7; d = (d + 1) % 7, n++) {
      week[d] = times;
      if (d === to) break;
    }
  }
  return week;
}

export function inSeason(season, date) {
  if (!season) return true;
  const md = `${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return season.from <= season.to ? md >= season.from && md <= season.to : md >= season.from || md <= season.to;
}

const monthDay = (md) => { const [m, d] = md.split("-").map(Number); return `${d} ${MONTHS[m - 1]}`; };
const longDate = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const reason = (c) => (c.reason ? ` ${c.reason}` : "");

/** Closures that haven't ended yet. Past ones disappear. */
export const liveClosures = (stop, date) => (stop.closures || []).filter((c) => c.to >= isoDay(date));

/** Why the stop is shut all day, or null. */
export function closedOn(stop, date) {
  const closure = liveClosures(stop, date).find((c) => !c.from || c.from <= isoDay(date));
  if (closure) return closure.message ?? `${closure.from === closure.to ? "Closed today" : `Closed until ${longDate(closure.to)}`}.${reason(closure)}`;
  if (!inSeason(stop.season, date)) return `Closed for the season: open ${monthDay(stop.season.from)} to ${monthDay(stop.season.to)}.`;
  const week = parseHours(stop.hours);
  if (week && !week[date.getDay()]) return `Closed on ${DAYS[date.getDay()]}s — so closed today.`;
  return null;
}

/** How far ahead a coming closure is worth mentioning. */
const NOTICE_DAYS = 60;

/** Alerts for one stop, against today and (if given) the time you expect to arrive. */
export function alertsFor(stop, now, when) {
  const date = new Date(now);
  const out = [];
  const shut = closedOn(stop, date);
  if (shut) out.push({ level: "warn", closed: true, text: shut });
  const slots = !shut && when ? parseHours(stop.hours)?.[date.getDay()] : null;
  if (slots?.length) {
    const t = minutesOf(when);
    const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
    if (t >= slots.at(-1)[1]) out.push({ level: "warn", text: `Expected arrival ${clock(when)} is after closing time (${hhmm(slots.at(-1)[1])}).` });
    else if (!slots.some(([o, c]) => t + (stop.outside ?? 0) >= o && t < c)) {
      const next = slots.find(([o]) => o > t);
      out.push({ level: "warn", text: `Opens at ${hhmm(next[0])}; expected arrival ${clock(when)}.` });
    }
  }
  const horizon = isoDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() + NOTICE_DAYS));
  for (const c of liveClosures(stop, date)) {
    if (c.from && c.from > isoDay(date) && c.from <= horizon) out.push({ level: "info", text: `Closed ${c.from === c.to ? `on ${longDate(c.from)}` : `from ${longDate(c.from)} to ${longDate(c.to)}`}.${reason(c)}` });
  }
  if (stop.hoursNote) out.push({ level: "info", text: stop.hoursNote });
  return out;
}

/** "Does today work?" One answer for the whole tour. Breaks and skipped stops don't count. */
export function verdict(stops, now, skipped = {}) {
  const date = new Date(now);
  const closed = stops
    .filter((s) => s.kind !== "break" && !skipped[s.id])
    .map((s) => ({ stop: s, why: closedOn(s, date) }))
    .filter((x) => x.why);
  if (!closed.length) return { level: "ok", headline: "This tour works today.", closed };
  if (closed.every((x) => x.stop.optional)) return { level: "partial", headline: "The tour works today, with gaps.", closed };
  return { level: "no", headline: "Not a good day for the whole tour.", closed };
}
