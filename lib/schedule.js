// Times for every stop. Pure functions, no DOM.
//
// Each stop has `stay` (minutes there) and `travel` (minutes from the previous stop; `leg.minutes`
// replaces it for Tube and other rides). Arrival is the previous departure plus travel. A booked
// stop starts at its slot or when you arrive, whichever is later, so arriving early never pulls the
// booking forward. A skipped stop drops its stay; you still travel past it if anything follows.
// You can't reach the next stop before now. We can't tell travelling from lingering, so nothing moves
// until the time you were expected there has passed.
import { parseHM } from "./hours.js";

const MIN = 60_000;
/** This long past the expected arrival, the visit is over rather than running late. */
const GIVEN_UP = 4 * 60 * MIN;
export const travelTo = (s, i) => (i === 0 ? 0 : (s.leg?.minutes ?? s.travel ?? 0));

export function todayAt(hhmm, now) {
  const d = new Date(now);
  d.setHours(0, parseHM(hhmm), 0, 0);
  return d.getTime();
}

export const slotFor = (stop, state) => state.bookings?.[stop.id] || stop.booking?.time;

/** When you'd leave a stop you reached at `ts`. */
function departure(stop, ts, state, now) {
  const start = stop.booking ? Math.max(ts, todayAt(slotFor(stop, state), now)) : ts;
  return start + stop.stay * MIN;
}

/**
 * Walk the route from stop `from`, reached at `ts`. Returns the expected arrival at each later stop
 * and when you'd leave the last one you don't skip.
 */
function chain(stops, from, ts, state, now, notBefore = 0) {
  const at = [];
  at[from] = ts;
  let depart = state.skipped?.[stops[from].id] && !state.arrivals[stops[from].id] ? ts : departure(stops[from], ts, state, now);
  let floor = notBefore; // applies to the first stop you don't skip
  let end = depart;
  for (let i = from + 1; i < stops.length; i++) {
    const s = stops[i];
    at[i] = depart + travelTo(s, i) * MIN;
    if (state.skipped?.[s.id]) depart = at[i];
    else {
      at[i] = Math.max(at[i], floor);
      floor = 0;
      end = depart = departure(s, at[i], state, now);
    }
  }
  return { at, end };
}

export function schedule(stops, { plannedStart, finishTravel = 0 }, state, now = Date.now()) {
  const index = new Map(stops.map((s, i) => [s.id, i]));
  const arrived = stops.filter((s) => state.arrivals[s.id]);
  const live = arrived.length > 0;
  const lastIndex = live ? index.get(arrived.at(-1).id) : 0; // furthest along the route
  const lastTs = live ? state.arrivals[stops[lastIndex].id] : todayAt(plannedStart, now);
  // Past the time you were expected at the next stop? Count its arrival as now.
  let ahead = chain(stops, lastIndex, lastTs, state, now);
  const next = stops.findIndex((s, i) => i > lastIndex && !state.skipped?.[s.id]);
  const current = live && next > 0 && new Date(now).toDateString() === new Date(lastTs).toDateString()
    && now - ahead.at[next] <= GIVEN_UP;
  let late = 0;
  if (current && now > ahead.at[next]) {
    late = now - ahead.at[next];
    ahead = chain(stops, lastIndex, lastTs, state, now, now);
  }

  let delta = 0, startedAt = null;
  if (live) {
    // Pace: compare with what the plan expected from your first check-in, allowing for skips and slots.
    const first = [...arrived].sort((a, b) => state.arrivals[a.id] - state.arrivals[b.id])[0];
    startedAt = state.arrivals[first.id];
    const from = Math.min(index.get(first.id), lastIndex);
    const planned = chain(stops, from, startedAt, state, now).at[lastIndex];
    delta = Math.round((lastTs - planned + late) / MIN);
  }

  const at = (s) => {
    const i = index.get(s.id);
    if (state.arrivals[s.id]) return { ts: state.arrivals[s.id], kind: "arrived" };
    if (state.skipped?.[s.id] || (live && i < lastIndex)) return { ts: null, kind: "skipped" };
    return { ts: ahead.at[i], kind: live ? "forecast" : "suggested" };
  };

  /** For an upcoming booked stop: when to leave the one before, and whether the slot is safe. */
  const booking = (s) => {
    const t = at(s);
    if (!s.booking || t.kind === "arrived" || t.kind === "skipped") return null;
    const i = index.get(s.id);
    const slot = todayAt(slotFor(s, state), now);
    const early = (s.booking.arriveEarly || 0) * MIN;
    // The walk or ride there, including past any skipped stops just before it.
    let from = i - 1;
    while (from >= 0 && state.skipped?.[stops[from].id]) from--;
    let travel = 0;
    for (let k = from + 1; k <= i; k++) travel += travelTo(stops[k], k) * MIN;
    const leaveBy = slot - early - travel;
    let risk = t.ts > slot ? "miss" : t.ts > slot - early ? "tight" : "ok";
    // It's the very next stop: you may well be on your way, so prompt rather than predict.
    if (risk !== "miss" && current && i === next && now > leaveBy && now <= slot) risk = "go";
    return { time: slotFor(s, state), slot, leaveBy, risk, spare: Math.max(0, Math.round((slot - early - t.ts) / MIN)) };
  };

  return { live, startedAt, delta, lastIndex, visited: arrived.length, at, booking, finishAt: ahead.end + finishTravel * MIN };
}
