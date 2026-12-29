import { test } from "node:test";
import assert from "node:assert/strict";
import { schedule, todayAt } from "../lib/schedule.js";
import { clock } from "../lib/hours.js";

const now = new Date(2027, 5, 5, 9, 0).getTime(); // a Saturday morning
const at = (hhmm) => todayAt(hhmm, now);
// A 10:00 · B 10:30 · lunch 11:30 · house 12:45 (slot 13:00) · E 14:10 · F 14:40 · finish 15:05
const stops = [
  { id: "a", stay: 20 },
  { id: "b", stay: 30, travel: 10 },
  { id: "lunch", kind: "break", stay: 45, leg: { minutes: 30 } },
  { id: "house", stay: 60, travel: 30, booking: { time: "13:00", arriveEarly: 10 } },
  { id: "e", stay: 20, travel: 10 },
  { id: "f", stay: 15, travel: 10 },
];
const byId = Object.fromEntries(stops.map((s) => [s.id, s]));
const run = ({ arrivals = {}, skipped = {}, bookings = {} } = {}, when = now) =>
  schedule(stops, { plannedStart: "10:00", finishTravel: 10 }, { arrivals, skipped, bookings }, when);
const times = (sch) => stops.map((s) => (sch.at(s).ts ? clock(sch.at(s).ts) : "-"));
const skip = (...ids) => ({ skipped: Object.fromEntries(ids.map((id) => [id, 1])) });
const PLAN = ["10:00", "10:30", "11:30", "12:45", "14:10", "14:40"];

test("suggested times follow stay, travel, legs and the booked slot", () => {
  const s = run();
  assert.deepEqual(times(s), PLAN);
  assert.equal(clock(s.finishAt), "15:05");
  assert.equal(clock(s.booking(byId.house).leaveBy), "12:20");
  assert.equal(s.booking(byId.house).risk, "ok");
});

test("on time", () => {
  const s = run({ arrivals: { a: at("10:00"), b: at("10:30") } }, at("10:31"));
  assert.equal(s.delta, 0);
  assert.deepEqual(times(s), PLAN);
});

test("early: later stops move up but the booking holds", () => {
  const s = run({ arrivals: { a: at("10:00"), b: at("10:10") } }, at("10:11"));
  assert.equal(s.delta, -20);
  assert.deepEqual(times(s), ["10:00", "10:10", "11:10", "12:25", "14:10", "14:40"]);
  assert.equal(s.booking(byId.house).spare, 25);
});

test("late: the slot is tight, then missed", () => {
  const tight = run({ arrivals: { a: at("10:00"), b: at("10:40") } }, at("10:41"));
  assert.equal(tight.delta, 10);
  assert.equal(tight.booking(byId.house).risk, "tight");
  const miss = run({ arrivals: { a: at("10:00"), b: at("11:00") } }, at("11:01"));
  assert.equal(miss.booking(byId.house).risk, "miss");
  assert.equal(clock(miss.at(byId.e).ts), "14:25");
});

test("the slot is at risk once leave-by has passed, even without a new check-in", () => {
  const s = run({ arrivals: { a: at("10:00") } }, at("12:40"));
  assert.equal(s.booking(byId.house).risk, "miss");
});

test("changing the slot moves what follows", () => {
  const s = run({ bookings: { house: "14:00" } });
  assert.deepEqual(times(s).slice(3), ["12:45", "15:10", "15:40"]);
  assert.equal(run({ bookings: { house: "12:00" } }).booking(byId.house).risk, "miss");
});

test("skipping a middle stop drops its stay and keeps the walking", () => {
  const s = run(skip("b"));
  assert.deepEqual(times(s), ["10:00", "-", "11:00", "12:15", "14:10", "14:40"]);
});

test("skipping the stop before a booking leaves the booking where it was", () => {
  const s = run({ arrivals: { a: at("10:00"), b: at("11:00") }, ...skip("lunch") }, at("11:01"));
  assert.equal(clock(s.at(byId.house).ts), "12:30");
  assert.equal(s.booking(byId.house).risk, "ok");
  assert.equal(clock(s.at(byId.e).ts), "14:10");
});

test("skipping the booking frees the time after it", () => {
  const s = run(skip("house"));
  assert.equal(clock(s.at(byId.e).ts), "12:55");
  assert.equal(s.booking(byId.house), null);
});

test("skipping a break", () => {
  const s = run(skip("lunch"));
  assert.equal(clock(s.at(byId.house).ts), "12:00");
  assert.equal(clock(s.at(byId.e).ts), "14:10");
});

test("skipping the last stops brings the finish forward", () => {
  assert.equal(clock(run(skip("f")).finishAt), "14:40");
  assert.equal(clock(run(skip("e", "f")).finishAt), "14:10");
  assert.equal(clock(run({ arrivals: { a: at("10:00") }, ...skip("b", "lunch", "house", "e", "f") }, at("10:01")).finishAt), "10:30");
});

test("undoing a skip restores the plan", () => assert.deepEqual(times(run({ skipped: {} })), PLAN));

test("stops passed without checking in are skipped, and pace ignores skips", () => {
  const s = run({ arrivals: { a: at("10:00"), lunch: at("11:00") }, ...skip("b") }, at("11:01"));
  assert.equal(s.delta, 0);
  assert.equal(s.at(byId.b).kind, "skipped");
});

test("still at the first stop long after: nothing is in the past", () => {
  const s = run({ arrivals: { a: at("10:00") } }, at("12:50"));
  assert.equal(s.delta, 140);
  assert.deepEqual(times(s), ["10:00", "12:50", "13:50", "15:05", "16:15", "16:45"]);
  assert.equal(clock(s.finishAt), "17:10");
  assert.equal(s.booking(byId.house).risk, "miss");
});

test("nothing moves until you're overdue at the next stop", () => {
  const s = run({ arrivals: { a: at("10:00") } }, at("10:29"));
  assert.equal(s.delta, 0);
  assert.deepEqual(times(s), PLAN);
});

// A short stop, a long ride, then more stops and lunch before a booked slot.
const ride = [
  { id: "cohen", stay: 8 },
  { id: "flats", stay: 15, leg: { minutes: 55 } },
  { id: "gallery", stay: 40, travel: 0 },
  { id: "road", stay: 15, travel: 10 },
  { id: "lunch", kind: "break", stay: 45, travel: 10 },
  { id: "house", stay: 60, travel: 30, booking: { time: "14:00", arriveEarly: 5 } },
];
const onRide = (arrivals, when) => schedule(ride, { plannedStart: "10:12" }, { arrivals }, at(when));

test("on time and still on the train", () => {
  for (const when of ["10:50", "11:14"]) {
    const s = onRide({ cohen: at("10:12") }, when);
    assert.equal(s.delta, 0);
    assert.equal(clock(s.at(ride[1]).ts), "11:15");
    assert.notEqual(s.booking(ride[5]).risk, "miss");
  }
});

test("lingering with the booking several stops away", () => {
  const s = onRide({ cohen: at("10:12"), flats: at("11:15") }, "13:50");
  assert.equal(s.booking(ride[5]).risk, "miss");
  assert.equal(clock(s.at(ride[5]).ts), "16:20");
});

test("heading to the next stop's booking after leave-by: prompt, don't predict a miss", () => {
  const arrivals = { a: at("10:00"), b: at("10:30"), lunch: at("11:30") };
  assert.equal(run({ arrivals }, at("12:15")).booking(byId.house).risk, "ok");
  const walking = run({ arrivals }, at("12:30"));
  assert.equal(walking.booking(byId.house).risk, "go");
  assert.equal(walking.delta, 0);
  assert.equal(run({ arrivals }, at("13:00")).booking(byId.house).risk, "go");
  assert.equal(run({ arrivals }, at("13:05")).booking(byId.house).risk, "miss");
});

test("a skipped next stop, travelling and lingering", () => {
  const state = { arrivals: { a: at("10:00") }, ...skip("b") };
  const travelling = run(state, at("10:50"));
  assert.equal(travelling.delta, 0);
  assert.deepEqual(times(travelling), ["10:00", "-", "11:00", "12:15", "14:10", "14:40"]);
  const lingering = run(state, at("11:20"));
  assert.equal(lingering.delta, 20);
  assert.deepEqual(times(lingering), ["10:00", "-", "11:20", "12:35", "14:10", "14:40"]);
});

test("leave-by allows for walking past a skipped stop", () => {
  assert.equal(clock(run(skip("lunch")).booking(byId.house).leaveBy), "11:50");
});

test("times stop creeping once the last stop is reached", () => {
  const arrivals = { a: at("10:00"), f: at("14:40") };
  assert.equal(clock(run({ arrivals }, at("16:30")).finishAt), "15:05");
  const skipped = run({ arrivals: { a: at("10:00") }, ...skip("b", "lunch", "house", "e", "f") }, at("13:00"));
  assert.equal(clock(skipped.finishAt), "10:30");
});

test("times stop creeping once the visit is clearly over", () => {
  const arrivals = { a: at("10:00"), b: at("10:30") };
  for (const later of [at("20:00"), at("10:45") + 24 * 3600_000]) {
    const s = run({ arrivals }, later);
    assert.equal(s.delta, 0);
    assert.equal(clock(s.finishAt), "15:05");
  }
});
