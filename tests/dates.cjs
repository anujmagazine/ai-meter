process.env.TZ = "Asia/Kolkata";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ctx = vm.createContext({ URL });
vm.runInContext(
  fs.readFileSync(path.join(__dirname, "../extension/core.js"), "utf8"),
  ctx,
);
const at = (s) => Date.parse(s + "+05:30");
const now = at("2031-12-26T10:00:00");

test("weekly resets read the same in either date order", () => {
  const expected = at("2032-01-01T15:00:00");
  for (const raw of [
    "Jan 1 at 3:00 PM",
    "Jan 1, 2032, 3:00 PM",
    "1 Jan at 3:00 PM",
    "1 Jan, 3:00 pm",
    "1 Jan 3:00 pm",
    "1 January 2032 at 15:00",
    "Thu, 1 Jan, 15:00",
    "3:00 PM on 1 Jan",
  ])
    assert.equal(ctx.deadline(raw, now), expected, raw);
  // Minutes or hours next to a month are not the day.
  assert.equal(ctx.deadline("9:07 Dec 28", now), at("2031-12-28T09:07:00"));
  assert.equal(ctx.deadline("28 Dec 21:07", now), at("2031-12-28T21:07:00"));
});

test("an unreadable date is unknown, never today or tomorrow", () => {
  for (const raw of ["Jan at 3:00 PM", "01/01 at 3:00 PM", "2032-01-01 15:00"])
    assert.equal(ctx.deadline(raw, now), null, raw);
});

test("resets without a date keep working", () => {
  assert.equal(ctx.deadline("at 3:00 PM", now), at("2031-12-26T15:00:00"));
  assert.equal(ctx.deadline("9:00 AM", now), at("2031-12-27T09:00:00"));
  assert.equal(ctx.deadline("Sunday 11:30 PM", now), at("2031-12-28T23:30:00"));
  assert.equal(ctx.deadline("in 3d 23h", now), now + 95 * 3600000);
});

test("Copilot reads its reset in either date order", () => {
  const read = (text) => {
    const url = "https://example.test/usage";
    const panel = {
      innerText: "Usage\nLimits reset on " + text + "\nUsage limit",
      querySelector: () => ({ getAttribute: () => "40% remaining" }),
    };
    const meter = {
      getBoundingClientRect: () => ({ width: 10 }),
      closest: () => panel,
    };
    ctx.location = { href: url };
    ctx.document = {
      querySelector: (q) =>
        q.includes("navigation") ? { querySelector: () => true } : meter,
    };
    const row = ctx.readCopilot(4, url, false);
    return row && ctx.monthlyReading(row, now)?.week.end;
  };
  for (const text of [
    "1 January",
    "January 1",
    "1 January 2032",
    "January 1, 2032",
  ])
    assert.equal(read(text), at("2032-01-01T00:00:00"), text);
  assert.equal(read("January 2032"), null);
});
