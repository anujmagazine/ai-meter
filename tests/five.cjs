process.env.TZ = "Asia/Kolkata";
const fs = require("fs"),
  vm = require("vm"),
  assert = require("assert/strict");
const read = (n) =>
  fs.readFileSync(
    require("node:path").join(__dirname, "../extension") + "/" + n,
    "utf8",
  );
const fixtures = [
  [
    "5-hour limit\nResets in 5h 0m\n63% left",
    "Weekly limit\nResets in 3d 23h\n72% left",
  ],
  [
    "Current session\nStarts with your first message\n0%",
    "This week\n\nResets Sunday 11:30 PM\nNow: day 2 of 7\n27%",
  ],
  [
    "Current usage\ninfo\n0% used\nResets at 9:07 AM",
    "Weekly limit\nResets Dec 16 at 9:07 AM\n9% used",
  ],
  [
    "Weekly Limit\n17%\nused\nResets Sun, Dec 21 at 5:24 PM\nAutomations\n17%\nExtra Usage Credits",
  ],
];
let work = true,
  stage = 0;
let data = {},
  tabs = {},
  counter = 0,
  alarms = {},
  signals = {},
  active = false,
  broken = false;
const event = (k) => ({
  addListener: (f) => (signals[k] = f),
  removeListener: () => {},
});
let now = Date.parse("2031-12-16T08:45:00+05:30");
class Clock extends Date {
  static now() {
    return now;
  }
}
let chrome = {
  runtime: {
    onStartup: event("startup"),
    onInstalled: event("setup"),
    onMessage: event("msg"),
  },
  storage: {
    local: {
      set: async (v) => Object.assign(data, v),
      get: async () => ({ ...data }),
    },
  },
  alarms: {
    onAlarm: event("tick"),
    clear: async (k) => delete alarms[k],
    create: async (k, o) =>
      (alarms[k] = { scheduledTime: now + 60000 * o.periodInMinutes }),
    get: async (k) => alarms[k],
  },
  windows: { getAll: async () => [{ id: 5 }] },
  tabs: {
    onActivated: event("activate"),
    create: async (o) => {
      assert.equal(o.active, false);
      let id = ++counter;
      return (tabs[id] = { ...o, id, active: active && id % 5 === 0 });
    },
    remove: async (id) => delete tabs[id],
    get: async (id) => tabs[id],
  },
  action: {
    setBadgeText: async () => {},
    setBadgeBackgroundColor: async () => {},
    setTitle: async () => {},
  },
  scripting: {
    executeScript: async ({ func, args: [i, url, open] }) => {
      if (broken && i === 2) throw Error("unavailable");
      ctx.location = { href: url };
      if (i === 4) {
        const visible = { getBoundingClientRect: () => ({ width: 10 }) };
        const label = { getAttribute: () => "100% remaining, 3,500 credits" };
        const panel = {
          innerText:
            "Usage\nLimits reset on 1 January\nUsage limit\n100% remaining",
          querySelector: () => label,
        };
        const meter = { ...visible, closest: () => panel };
        const button = {
          ...visible,
          dataset: {},
          getAttribute: () => String(stage === 1),
          click: () => (stage = 1),
        };
        const usage = {
          ...visible,
          dataset: {},
          innerText: "Usage",
          click: () => (stage = 2),
        };
        const nav = {
          querySelector: (q) => (q.includes("Work account") ? work : button),
          querySelectorAll: () => (stage === 1 ? [usage] : []),
        };
        ctx.document = {
          querySelector: (q) =>
            q.includes("navigation")
              ? nav
              : q.includes("progressbar") && stage === 2
                ? meter
                : null,
        };
        return [{ result: func(i, url, open) }];
      }
      ctx.document = {
        querySelectorAll: () =>
          fixtures[i].map((innerText) => ({
            innerText: innerText.split("\n")[0],
            getBoundingClientRect: () => ({ width: 100 }),
            parentElement: { innerText },
          })),
      };
      return [{ result: func(i, url) }];
    },
  },
};
let allowed = () => true;
chrome.permissions = {
  contains: async ({ origins }) => allowed(origins[0]),
  onRemoved: event("removed"),
};
const ctx = vm.createContext({
  chrome,
  URL,
  Date: Clock,
  setTimeout: (f, n) => {
    now += n;
    queueMicrotask(f);
  },
  importScripts: () => {},
});
chrome.tabs.onUpdated = event("updated");
vm.runInContext(
  read("core.js") + "\n" + read("metrics.js") + "\n" + read("worker.js"),
  ctx,
);
(async () => {
  await signals.setup();
  assert.equal(data.count, 5);
  for (let i = 0; i < 5; i++) assert.equal(data["history" + i].length, 1);
  assert.equal(data.period, 60);
  assert.deepEqual(Object.keys(tabs), []);
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => data[i].week.left),
    [72, 73, 91, 83],
  );
  assert.equal(ctx.pick(data, now), 2);
  assert.equal(data[1].session.idle, true);
  assert.equal(data[1].week.end, Date.parse("2031-12-21T23:30:00+05:30"));
  assert.equal(data[3].week.end, Date.parse("2031-12-21T17:24:00+05:30"));
  assert.equal(
    ctx.deadline("Jan 2 at 12:05 AM", Date.parse("2031-12-31T23:00:00+05:30")),
    Date.parse("2032-01-02T00:05:00+05:30"),
  );
  assert.equal(ctx.fresh(data[2], data[2].week.end, 60), false);
  assert.equal(data[4].credits, 3500);
  assert.equal(data[4].week.left, 100);
  assert.equal(data[4].week.end, Date.parse("2032-01-01T00:00:00+05:30"));
  assert.equal(ctx.pace(data[4], now)[0], "Underutilized");
  assert.equal(
    ctx.pace({ ...data[4], week: { ...data[4].week, left: 52 } }, now)[0],
    "On track",
  );
  work = false;
  assert.equal(ctx.readCopilot(4, ctx.location.href, true), null);
  work = true;

  await ctx.schedule(15);
  now = alarms.sync.scheduledTime;
  active = true;
  await signals.tick({ name: "sync" });
  assert.equal(data.scheduledCount, 5);
  assert.deepEqual(Object.keys(tabs), ["10"]);
  broken = true;
  active = false;
  await Promise.all([ctx.sync("Manual"), ctx.sync("Manual")]);
  assert.equal(counter, 15);
  assert.equal(data.count, 4);
  assert.equal(data[2].error, true);
  assert.equal(data[2].week.left, 91);
  await ctx.schedule(0);
  await signals.startup();
  assert.equal(counter, 15);
  assert.equal(alarms.sync, undefined);
  const url = "https://grok.com/?_s=usage";
  tabs[99] = { active: true, url };
  data[3] = { error: true };
  const original = chrome.scripting.executeScript;
  let tries = 0;
  chrome.scripting.executeScript = async (opts) =>
    opts.args[0] === 3 && ++tries < 29 ? [] : original(opts);
  await ctx.visibleGrok(99);
  assert.equal(data[3].week.left, 83);
  assert.equal(data[3].viaPage, true);
  assert.ok(tabs[99]);
  tries = 0;
  await ctx.sync("Manual");
  assert.equal(data[3].week.left, 83);
  assert.equal(data[3].error, undefined);
  chrome.tabs.create = async (o) => (tabs[120] = { ...o, id: 120 });
  stage = 0;
  data[4] = {};
  await ctx.openCopilot();
  assert.equal(data[4].viaPage, true);
  assert.equal(data[4].credits, 3500);
  allowed = () => false;
  const before = counter;
  await ctx.sync("Manual");
  assert.equal(counter, before);
  allowed = (url) => url === "https://claude.ai/*";
  assert.deepEqual(Array.from(await ctx.enabledProviders()), [1]);
  assert.equal(ctx.pick(data, now, []), undefined);
  console.log(
    "PASS: setup, five meters, dates, rollover, expiry, prioritization, scheduled sync, tab protection, failure retention, overlap, pause, delayed Grok and visible fallback",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
