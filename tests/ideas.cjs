const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const read = (n) =>
  fs.readFileSync(path.join(__dirname, "../extension", n), "utf8");
const { features } = JSON.parse(read("ideas.json"));
const { ideaWeek, ideaOptions } = vm.runInNewContext(
  require("./helpers/load.cjs").core +
    read("ideas.js").split("const showIdeas")[0] +
    ";({ideaWeek,ideaOptions})",
);
const time = Date.now(),
  hour = 3600000;
const sample = { at: time, week: { left: 80, end: time + hour } };
const pick = (r, i = 0, budget = 15, week = 1) =>
  ideaOptions(features, i, r, time, 60, budget, week, 0, "my project");
test("weekly rotation follows local Monday", () => {
  const week = (d) => ideaWeek(new Date(2026, 11, d, 0, 0));
  assert.equal(week(13) + 1, week(14));
  assert.equal(week(14), week(20));
});
test("all providers have dated and established tools, varied prompts and time budgets", () => {
  for (let i = 0; i < 5; i++) {
    const items = features.filter((f) => f.provider === i);
    assert.ok(items.some((f) => f.date) && items.some((f) => !f.date));
    for (const f of items) {
      assert.equal(new URL(f.url).protocol, "https:");
      for (const [n, title, prompt] of f.tasks)
        assert.ok(n > 0 && title && prompt.includes("{goal}"));
    }
    assert.equal(pick(sample, i, 5).minutes, 5);
    assert.notEqual(pick(sample, i, 15, 1).title, pick(sample, i, 15, 2).title);
  }
});
test("skip stale, blocked, low or expired readings and tasks longer than time left", () => {
  for (const patch of [
    { at: time - 2 * hour },
    { error: true },
    { session: { left: 0 } },
    { week: { left: 14, end: time + hour } },
    { week: { left: 80, end: time + 60000 } },
    { week: { left: 85, end: time - 1 } },
    { week: { left: 25, end: time + 150 * hour } },
  ])
    assert.equal(pick({ ...sample, ...patch }), null);
  assert.equal(pick(undefined), null);
  assert.equal(
    pick({ ...sample, week: { left: 70, end: time + 6 * 60000 } }).minutes,
    5,
  );
});
