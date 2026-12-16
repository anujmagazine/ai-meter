process.env.TZ = "Asia/Kolkata";
const vm = require("vm"),
  assert = require("assert/strict"),
  ctx = {};
vm.runInNewContext(
  require("fs").readFileSync(
    require("node:path").join(__dirname, "../extension/core.js"),
    "utf8",
  ),
  ctx,
);
const now = Date.now(),
  row = (left, h) => ({ at: now, week: { left, end: now + h * 3600000 } });
for (const [left, h, status] of [
  [25, 24, "Use urgently"],
  [25, 25, "On track"],
  [65, 84, "Underutilized"],
  [35, 84, "Conserve"],
  [50, 84, "On track"],
  [0, 4, "Exhausted"],
  [99, 0, "Unavailable"],
  [99, 7 / 60, "Use urgently"],
  [88, 134.5, "On track"],
])
  assert.equal(ctx.pace(row(left, h), now)[0], status);
for (const extra of [
  { error: true },
  { at: now - 7200000 },
  { session: { left: 0 } },
])
  assert.equal(ctx.pick({ 0: { ...row(99, 2), ...extra } }, now), undefined);
console.log("Color boundaries and recommendations passed");
