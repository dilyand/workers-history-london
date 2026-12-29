import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHours, inSeason, closedOn, alertsFor, verdict } from "../lib/hours.js";

const date = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min);
const SAT = date(2027, 6, 5), MON = date(2027, 6, 7);
const house = { id: "house", hours: { "wed-sun": "11:00-13:00, 14:00-17:00" }, season: { from: "03-01", to: "10-31" } };

test("hours by day, including wrapping ranges", () => {
  const week = parseHours({ "fri-mon": "10:00-16:00", wed: "open" });
  assert.deepEqual(week.map(Boolean), [true, true, false, true, false, true, true]);
  assert.equal(parseHours(undefined), null);
  assert.throws(() => parseHours({ funday: "open" }));
  assert.throws(() => parseHours({ mon: "16:00-10:00" }));
});

test("seasons, including over New Year", () => {
  assert.equal(inSeason(house.season, date(2027, 3, 1)), true);
  assert.equal(inSeason(house.season, date(2027, 11, 1)), false);
  assert.equal(inSeason({ from: "11-01", to: "02-28" }, date(2027, 1, 10)), true);
});

test("closed by weekday, season or closure; past closures disappear", () => {
  assert.match(closedOn(house, MON), /Mondays/);
  assert.match(closedOn(house, date(2027, 12, 4)), /season/);
  assert.equal(closedOn(house, SAT), null);
  const works = { closures: [{ from: "2027-06-01", to: "2027-06-05", reason: "Works." }] };
  assert.match(closedOn(works, SAT), /until 5 June 2027\. Works\./);
  assert.equal(closedOn(works, MON), null);
  assert.equal(closedOn({ closures: [{ to: "2027-06-05", message: "Reopens Sunday." }] }, SAT), "Reopens Sunday.");
  assert.deepEqual(alertsFor(works, MON), []);
  assert.match(alertsFor(works, date(2027, 5, 1))[0].text, /from 1 June 2027/);
});

test("a one-day closure is not described as a range", () => {
  const day = { closures: [{ from: "2027-06-05", to: "2027-06-05" }] };
  assert.equal(closedOn(day, date(2027, 6, 5)), "Closed today.");
  assert.equal(alertsFor(day, date(2027, 6, 1))[0].text, "Closed on 5 June 2027.");
});

test("arrival early, in a lunch gap, late and in time", () => {
  const text = (h, m) => alertsFor(house, SAT, date(2027, 6, 5, h, m))[0]?.text;
  assert.match(text(10, 0), /Opens at 11:00/);
  assert.match(text(13, 30), /Opens at 14:00/);
  assert.match(text(17, 0), /after closing time \(17:00\)/);
  assert.equal(text(15, 0), undefined);
});

test("time spent outside first counts towards opening", () => {
  const stop = { hours: { daily: "10:00-17:00" }, outside: 5 };
  const at = (h, m) => alertsFor(stop, SAT, date(2027, 6, 5, h, m))[0]?.text;
  assert.equal(at(9, 55), undefined);
  assert.match(at(9, 54), /Opens at 10:00/);
  assert.match(at(17, 0), /after closing time/);
});

test("one verdict for the whole tour", () => {
  const open = { id: "a" }, extra = { ...house, id: "x", optional: true };
  assert.equal(verdict([open, house], SAT).level, "ok");
  assert.equal(verdict([open, extra], MON).level, "partial");
  assert.equal(verdict([open, house], MON).level, "no");
  assert.equal(verdict([open, house], MON, { house: 1 }).level, "ok");
});

test("a coming closure is only mentioned when it is close", () => {
  const stop = { closures: [{ from: "2027-08-01", to: "2027-08-05" }] };
  assert.equal(alertsFor(stop, date(2027, 6, 5)).length, 1);
  assert.equal(alertsFor(stop, date(2027, 5, 1)).length, 0);
});
