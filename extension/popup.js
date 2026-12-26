const $ = (s) => document.querySelector(s);
const time = (t) =>
  new Date(t).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
const date = (t) =>
  new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
  " · " +
  time(t);
const day = (t) =>
  new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric" });
function duration(ms) {
  const m = Math.ceil(ms / 60000);
  return m >= 1440
    ? Math.floor(m / 1440) + "d " + Math.floor((m % 1440) / 60) + "h"
    : m >= 60
      ? Math.floor(m / 60) + "h " + (m % 60) + "m"
      : m + "m";
}
let copied = { i: -1, text: "" };
async function copyReport(i, r) {
  let text = "Copied";
  try {
    await navigator.clipboard.writeText(
      problemReport(i, r, {
        version: chrome.runtime.getManifest().version,
        browser: browserInfo(navigator),
      }),
    );
  } catch {
    text = "Copy failed";
  }
  copied = { i, text };
  await update();
  setTimeout(() => {
    copied = { i: -1, text: "" };
    update();
  }, 4000);
}
function render(d, enabled) {
  const now = Date.now(),
    period = d.period ?? 60,
    busy = d.started && now - d.started < 145000;
  $("#refresh").disabled = !!busy || !enabled.length;
  const due = upcoming(d, enabled, now);
  $("#due").hidden = !due.length;
  if (due.length)
    $("#due").textContent =
      sites[due[0].i][0] +
      " · " +
      dueLabel(due[0].days) +
      (due.length > 1 ? " · +" + (due.length - 1) : "") +
      "   →";
  $("#refresh").textContent = busy
    ? "Checking " + d.done + "/" + enabled.length
    : "↻  Refresh";
  $("#period").value = String(period);
  $("#next").textContent = period && d.next ? "Next " + time(d.next) : "";
  $("#log").textContent =
    d.notice ||
    (d.scheduled
      ? "Last scheduled check · " +
        date(d.scheduled) +
        " · " +
        d.scheduledCount +
        "/" +
        (d.scheduledTotal || 4)
      : period
        ? "Waiting for the first scheduled check"
        : "Automatic checks paused");
  $("#stamp").textContent = d.last
    ? d.reason + " · " + date(d.last)
    : "Local time";
  const best = pick(d, now, enabled),
    w = d[best]?.week;
  $("#eyebrow").textContent = w
    ? pace(d[best], now, period)[0].toUpperCase() + " · NEXT PRIORITY"
    : "AI CAPACITY";
  $("#title").textContent = w
    ? sites[best][0] + " · " + w.left + "% left"
    : busy
      ? "Reading your dashboards…"
      : d.last
        ? "No priority right now"
        : "Connect your dashboards";
  $("#hint").textContent = w
    ? d[best].monthly
      ? "Monthly credits reset on " + day(w.end) + "."
      : "Weekly allowance resets in " + duration(w.end - now) + "."
    : busy
      ? "You can close this popup while checks finish."
      : "Refresh to check your selected providers.";
  // Rows are rebuilt on every update, so keep keyboard focus on a report button.
  const focused = document.activeElement?.dataset.report;
  $("main").replaceChildren();
  if (!enabled.length) {
    $("#title").textContent = "Choose your providers";
    $("#hint").textContent =
      "Open Providers to give AI Meter access to a dashboard.";
    $("#log").textContent = "No providers selected";
    $("#next").textContent = "";
  }
  sites.forEach(([name, url], i) => {
    if (!enabled.includes(i)) return;
    const r = d[i],
      s = r?.session,
      ok = fresh(r, now, period),
      expired = r?.week?.end && r.week.end <= now;
    const box = $("template").content.firstElementChild.cloneNode(true),
      q = (sel) => box.querySelector(sel);
    const [status, color, why] = pace(r, now, period);
    box.style.setProperty("--ink", color);
    q(".status").textContent = status;
    q(".status").title = why;
    q("a").textContent = name;
    q("a").href = url;
    q("a").title = "Open usage dashboard";
    q("strong").textContent = r?.week && !expired ? r.week.left + "%" : "—";
    q(".track div").style.width = (r?.week && !expired ? r.week.left : 0) + "%";
    if (i === 4) {
      q("a").title = "Open Copilot Work and read Usage";
      q("a").onclick = (e) => {
        e.preventDefault();
        chrome.runtime.sendMessage({ openCopilot: true });
      };
      if (ok && Number.isFinite(r.credits))
        q(".session").textContent =
          r.credits.toLocaleString("en-US") + " credits left";
    }
    if (ok && s && (!s.end || s.end > now)) {
      q(".session").textContent = "Session " + s.left + "% left";
      q(".session").title = s.end
        ? "Resets " + date(s.end)
        : s.idle
          ? "Starts with first message"
          : "Reset unknown";
    }
    const problem = describeProblem(r?.problem);
    q(".meta span").textContent = problem
      ? problem[0]
      : r?.error
        ? i === 4
          ? "Click Copilot Work to retry"
          : i === 3
            ? "Click Grok above to sync"
            : "Check sign-in or retry"
        : expired
          ? "Reset passed · refresh"
          : !r?.week
            ? "No reading yet"
            : !ok
              ? "Last known reading"
              : r.week.end
                ? "Resets " +
                  (r.monthly
                    ? day(r.week.end)
                    : (i === 0 ? "≈ " : "") + date(r.week.end))
                : "Reset time unavailable";
    q(".meta span").textContent =
      (i === 4 ? "Monthly" : "Weekly") + " · " + q(".meta span").textContent;
    if (!ok) q(".meta").classList.add("warn");
    q(".meta span:last-child").textContent = r?.at
      ? (ok ? "" : "Saved ") +
        (now - r.at < 60000
          ? "just now"
          : duration(Math.floor((now - r.at) / 60000) * 60000) + " ago")
      : "";
    if (problem) {
      const button = q(".problem button");
      q(".meta").classList.add("warn");
      q(".problem").hidden = false;
      q(".problem span").textContent =
        problem[1] +
        (r.error && (i === 3 || i === 4)
          ? " You can also click " + name + " above to read it in a tab."
          : "");
      button.dataset.report = i;
      button.setAttribute("aria-label", "Copy report for " + name);
      if (copied.i === i) {
        button.textContent = copied.text;
        button.setAttribute("aria-label", copied.text);
      }
      button.onclick = () => copyReport(i, r);
    }
    $("main").append(box);
    if (problem && focused === String(i)) q(".problem button").focus();
  });
}
async function update() {
  render(
    await chrome.storage.local.get([
      "period",
      "started",
      "done",
      "next",
      "notice",
      "scheduled",
      "scheduledCount",
      "scheduledTotal",
      "last",
      "reason",
      ...sites.flatMap((_, i) => [String(i), "plan" + i]),
    ]),
    await enabledProviders(),
  );
}
$("#refresh").onclick = () => chrome.runtime.sendMessage({ refresh: true });
$("#period").onchange = (e) =>
  chrome.runtime.sendMessage({ period: +e.target.value });
$("#providers").onclick = () => chrome.runtime.openOptionsPage();
const insights = (hash) =>
  chrome.tabs.create({ url: chrome.runtime.getURL("insights.html") + hash });
$("#ideas").onclick = () => insights("#ideas");
$("#insights").onclick = () => insights("#costs");
$("#due").onclick = () => insights("#costs");
chrome.permissions.onAdded.addListener(update);
chrome.permissions.onRemoved.addListener(update);
chrome.storage.onChanged.addListener(update);
setInterval(update, 15000);
update();
