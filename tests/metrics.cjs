const vm = require("node:vm"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  test = require("node:test");
const m = {};
vm.runInNewContext(
  fs.readFileSync(
    require("node:path").join(__dirname, "../extension/metrics.js"),
    "utf8",
  ),
  m,
);
const hour = 3600000,
  day = 24 * hour,
  now = new Date(2032, 0, 1, 12).getTime();
test("ignore failed, expired and duplicate samples while keeping reset boundaries", () => {
  const sample = (at, end, left = 80) => ({ at, week: { left, end } });
  const first = sample(now, now + day);
  const log = m.appendSample([{ at: now - 181 * day }], first, now);
  assert.equal(log.length, 1);
  assert.equal(m.appendSample(log, { ...first, error: true }, now).length, 1);
  const next = m.appendSample(log, sample(now + 1, now + day, 70), now + 2);
  assert.equal(next.length, 1);
  assert.equal(next[0].used, 30);
  assert.equal(
    m.appendSample(next, sample(now + 3, now + 7 * day), now + 3).length,
    2,
  );
  assert.equal(m.dailyReadings(log, now, 7).length, 1);
});
test("take one last reading per completed cycle and exclude distant or future resets", () => {
  const points = [
    [-16 * 24, -15 * 24, 1],
    [-171, -168, 30],
    [-169, -168, 40],
    [-2, -1, 80],
    [-0.5, 1, 5],
  ].map(([a, b, used]) => ({ at: now + a * hour, end: now + b * hour, used }));
  const stats = m.cycleStats(points, now, 90);
  assert.equal(stats.cycles.length, 2);
  assert.equal(stats.mean, 60);
  assert.equal(stats.delta, 40);
  assert.equal(m.cycleStats([], now, 30).mean, null);
});
test("monthly prices, annual prices, missing costs and missing history", () => {
  assert.equal(m.monthlyPrice({ amount: 0 }), 0);
  assert.equal(m.monthlyPrice({ amount: 120, term: "year" }), 10);
  assert.equal(m.unusedValue({ amount: 240, term: "year" }, 60), 8);
  assert.equal(m.unusedValue({ amount: 20 }, null), null);
  assert.equal(m.unusedValue({}, 50), null);
});
test("seven-day reminders, overdue dates, leap years and billing anchors", () => {
  assert.equal(
    m.upcoming(
      {
        plan0: { renewal: "2032-01-08" },
        plan1: { renewal: "2032-01-09" },
        plan2: { renewal: "2031-12-31" },
      },
      [0, 1, 2],
      now,
    ).length,
    2,
  );
  assert.equal(m.daysUntil("2032-01-01", now), 0);
  assert.equal(m.nextRenewal({ renewal: "2032-01-31" }), "2032-02-29");
  assert.equal(
    m.nextRenewal({ renewal: "2032-02-29", anchor: 31 }),
    "2032-03-31",
  );
  assert.equal(
    m.nextRenewal({ renewal: "2032-02-29", term: "year" }),
    "2033-02-28",
  );
});
