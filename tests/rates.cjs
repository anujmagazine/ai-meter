const vm = require("node:vm"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  test = require("node:test");
const ctx = {};
for (const name of ["metrics", "rates"])
  vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, "../extension", name + ".js"), "utf8"),
    ctx,
  );
const at = 1700000000;
const raw = {
  base_code: "USD",
  time_last_update_unix: at,
  time_next_update_unix: at + 86400,
  rates: { USD: 1, EUR: 0.8, INR: 80 },
};
const snap = ctx.rateSnapshot(raw, at * 1000);
test("reject bad or future feeds", () => {
  assert.equal(ctx.rateSnapshot(raw, 1), null);
  assert.equal(
    ctx.rateSnapshot({ ...raw, rates: { USD: 1, INR: -1 } }, at * 1000),
    null,
  );
});
test("mixed annual and monthly costs use full precision and cross rates", () => {
  const items = [
    {
      monthly: ctx.monthlyPrice({ amount: 100, term: "year" }),
      c: "USD",
      unused: 2,
    },
    { monthly: 120, c: "INR", unused: null },
    { monthly: 12, c: "EUR", unused: 4 },
  ];
  const result = ctx.combined(items, "INR", snap);
  assert.equal(result.total.toFixed(2), "1986.67");
  assert.equal(result.annual.toFixed(2), "23840.00");
  assert.equal(result.unused, 560);
  assert.equal(result.covered, 2);
  assert.equal(ctx.multiplier("INR", "USD", snap), 1 / 80);
});
test("offline, missing pairs and manual override never hide a missing cost", () => {
  const items = [
    { monthly: 10, c: "USD", unused: null },
    { monthly: 120, c: "INR", unused: null },
  ];
  assert.equal(ctx.combined(items, "INR", null).total, null);
  assert.equal(ctx.combined(items, "INR", null, { "USD-INR": 81 }).total, 930);
  assert.equal(ctx.combined(items, "INR", snap, { "USD-INR": 81 }).total, 930);
  assert.equal(ctx.combined(items, "INR", snap).unused, null);
  assert.equal(ctx.multiplier("USD", "USD", null), 1);
});
