importScripts(
  "core.js",
  "readers/chatgpt.js",
  "readers/claude.js",
  "readers/gemini.js",
  "readers/grok.js",
  "readers/copilot.js",
  "metrics.js",
);
const db = chrome.storage.local,
  alarm = "sync";
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let running;
async function saveReading(i, value, extra = {}) {
  if (!(await enabledProviders()).includes(i)) return;
  const key = "history" + i;
  const log = (await db.get(key))[key];
  await db.set({ [i]: value, [key]: appendSample(log, value), ...extra });
}
// Explain a tab that is not on the usage page. Chrome hides the address of any
// site the extension has no access to.
function offPage(tab, url) {
  if (tab.status && tab.status !== "complete") return "loading";
  if (!tab.url) return "redirected";
  const at = new URL(tab.url);
  if (at.origin !== new URL(url).origin) return "redirected";
  return /\/(log-?in|sign-?in|auth|oauth)\b/i.test(at.pathname)
    ? "signed_out"
    : "moved";
}
async function explain(id, args) {
  const results = await chrome.scripting
    .executeScript({ target: { tabId: id }, func: diagnosePage, args })
    .catch(() => []);
  return results[0]?.result || { code: "loading" };
}
async function collect(i, windowId) {
  const url = sites[i][1],
    rule = rules[i];
  let id,
    seen = "loading",
    touched = false;
  const watch = (info) => {
    if (info.tabId === id) touched = true;
  };
  chrome.tabs.onActivated.addListener(watch);
  try {
    const tab = await chrome.tabs.create({ url, active: false, windowId });
    id = tab.id;
    const until = Date.now() + (rule.wait || 22000);
    let partial;
    while (Date.now() < until) {
      await pause(900);
      const current = await chrome.tabs.get(id);
      if (current.active) touched = true;
      if (current.url !== url) {
        seen = offPage(current, url);
        continue;
      }
      const results = await chrome.scripting
        .executeScript({
          target: { tabId: id },
          func: rule.read || readPage,
          args: [i, url, !touched, rule.meter],
          injectImmediately: true,
        })
        .catch((e) => {
          seen = /permission|cannot access/i.test(e?.message)
            ? "access"
            : "loading";
        });
      if (!results) continue;
      seen = "page";
      const rows = results[0]?.result;
      if (!rows) continue;
      if (rule.monthly) {
        const value = monthlyReading(rows, Date.now());
        if (value) return value;
        continue;
      }
      partial = normalize(rows, Date.now());
      if (!rule.meter.session || rows.session) return partial;
    }
    if (partial) return partial;
    const problem = !navigator.onLine
      ? { code: "offline" }
      : seen === "page"
        ? await explain(id, [i, url, false, rule.meter])
        : { code: seen };
    throw Object.assign(Error("No meter"), { problem });
  } finally {
    try {
      if (id != null) {
        const t = await chrome.tabs.get(id);
        if (
          !touched &&
          !t.active &&
          !t.pinned &&
          !t.audible &&
          (!t.pendingUrl || t.pendingUrl === url) &&
          t.url === url
        )
          await chrome.tabs.remove(id);
      }
    } catch {}
    chrome.tabs.onActivated.removeListener(watch);
  }
}
async function run(reason) {
  const enabled = await enabledProviders();
  if (!enabled.length) return;
  const windows = await chrome.windows.getAll({ windowTypes: ["normal"] });
  const w = windows
    .filter((w) => !w.incognito)
    .sort((a, b) => Number(b.focused) - Number(a.focused))[0];
  if (!w) {
    await db.set({ notice: "Open a regular Chrome window to sync." });
    return;
  }
  const start = Date.now();
  await db.set({ started: start, notice: "", done: 0 });
  let done = 0;
  try {
    const queue = [...enabled];
    async function drain() {
      while (queue.length) {
        const i = queue.shift();
        if (!(await enabledProviders()).includes(i)) continue;
        let value;
        try {
          value = await collect(i, w.id);
        } catch (e) {
          const problem = {
            ...(e?.problem || { code: "interrupted" }),
            at: Date.now(),
          };
          const saved = (await db.get(String(i)))[i];
          value =
            saved?.viaPage && saved.at >= start
              ? saved
              : { ...saved, error: true, problem };
        }
        if ((await enabledProviders()).includes(i))
          await saveReading(i, value, { done: ++done });
      }
    }
    await Promise.all([drain(), drain()]);
    const at = Date.now(),
      data = await db.get(null),
      best = pick(data, at, enabled);
    const count = enabled.filter((i) =>
      fresh(data[i], at, data.period ?? 60),
    ).length;
    const soon =
      best !== undefined &&
      pace(data[best], at, data.period ?? 60)[0] === "Use urgently";
    await db.set({
      last: at,
      reason,
      count,
      ...(reason === "Scheduled"
        ? {
            scheduled: at,
            scheduledCount: count,
            scheduledTotal: enabled.length,
          }
        : {}),
    });
    await chrome.action.setBadgeBackgroundColor({
      color: soon ? "#bc253b" : "#687482",
    });
    await chrome.action.setBadgeText({
      text: soon
        ? data[best].week.left + "%"
        : count < enabled.length
          ? "!"
          : "",
    });
    await chrome.action.setTitle({
      title: soon
        ? sites[best][0] + " · capacity left at last sync"
        : "AI Meter · " + count + "/" + enabled.length + " updated",
    });
  } finally {
    await db.set({ started: 0 });
  }
}
function sync(reason) {
  if (!running)
    running = run(reason)
      .catch(() =>
        db.set({ started: 0, notice: "Refresh interrupted. Try again." }),
      )
      .finally(() => (running = null));
  return running;
}
async function schedule(period, first = false) {
  await chrome.alarms.clear(alarm);
  if (period)
    await chrome.alarms.create(alarm, {
      delayInMinutes: first ? 1 : period,
      periodInMinutes: period,
    });
  const next = (await chrome.alarms.get(alarm))?.scheduledTime || 0;
  await db.set({ period, next });
}
async function init(reason) {
  const { period = 60 } = await db.get("period");
  await schedule(period, reason === "Setup");
  if (period) await sync(reason);
}
chrome.runtime.onInstalled.addListener((details) => {
  if (details?.reason === "install") chrome.runtime.openOptionsPage();
  return init("Setup");
});
chrome.permissions.onRemoved.addListener(async () => {
  const enabled = await enabledProviders();
  await db.remove(
    sites
      .map((_, i) => i)
      .filter((i) => !enabled.includes(i))
      .flatMap((i) => [String(i), "history" + i, "plan" + i]),
  );
  await chrome.action.setBadgeText({ text: "" });
  await chrome.action.setTitle({ title: "AI Meter" });
});
chrome.runtime.onStartup.addListener(() => init("Startup"));
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== alarm) return;
  const next = await chrome.alarms.get(alarm);
  if (next) {
    await db.set({ next: next.scheduledTime });
    await sync("Scheduled");
  }
});
chrome.runtime.onMessage.addListener((m, s, reply) => {
  if (s.id !== chrome.runtime.id) return;
  if (m.openCopilot)
    enabledProviders().then((ids) => {
      if (ids.includes(4)) openCopilot();
    });
  else if (m.refresh) sync("Manual");
  else if ([0, 15, 30, 60, 180].includes(m.period)) schedule(m.period);
  reply(true);
});
// A click on the Copilot link explicitly opens a visible Usage panel.
async function openCopilot() {
  const url = sites[4][1];
  const { id } = await chrome.tabs.create({ url, active: true });
  const until = Date.now() + 60000;
  try {
    while (Date.now() < until) {
      await pause(1000);
      const tab = await chrome.tabs.get(id);
      if (!tab.active || tab.incognito) return;
      if (tab.url !== url) continue;
      const [x] = await chrome.scripting
        .executeScript({
          target: { tabId: id },
          func: readCopilot,
          args: [4, url, true],
          injectImmediately: true,
        })
        .catch(() => []);
      const reading = x?.result && monthlyReading(x.result, Date.now());
      if (reading) {
        await saveReading(4, { ...reading, viaPage: true });
        return;
      }
    }
  } catch {}
}
// Read a visible Grok dashboard when the user opens it. Never close that tab.
const reading = new Set();
async function visibleGrok(id) {
  const url = sites[3][1];
  if (reading.has(id)) return;
  reading.add(id);
  try {
    const until = Date.now() + 50000;
    while (Date.now() < until) {
      const tab = await chrome.tabs.get(id);
      if (!tab.active || tab.incognito || tab.url !== url) return;
      const [x] = await chrome.scripting
        .executeScript({
          target: { tabId: id },
          func: readPage,
          args: [3, url, false, rules[3].meter],
          injectImmediately: true,
        })
        .catch(() => []);
      if (x?.result?.week) {
        await saveReading(3, {
          ...normalize(x.result, Date.now()),
          viaPage: true,
        });
        return;
      }
      await pause(1200);
    }
  } catch {
  } finally {
    reading.delete(id);
  }
}
chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (
    tab.active &&
    tab.url === sites[3][1] &&
    (change.status === "complete" || change.url)
  )
    visibleGrok(id);
});
