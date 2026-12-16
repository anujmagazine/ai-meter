const $ = (s) => document.querySelector(s),
  db = chrome.storage.local;
let data = {},
  ids = [],
  now = Date.now();
const stamp = (t) =>
  new Date(t).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
const short = (t) =>
  new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const pct = (x) => (x == null ? "—" : Number(x.toFixed(1)) + "%");
const money = (n, c) =>
  n == null
    ? "—"
    : new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: c,
        currencyDisplay: "code",
      }).format(n);
function add(parent, tag, text) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  parent.append(e);
  return e;
}
function cells(parent, ...values) {
  const row = add(parent, "tr");
  return values.map((v) => add(row, "td", v));
}
function historyFor(i) {
  return (data["history" + i] || []).filter(
    (p) => p.at >= now - RETENTION * DAY,
  );
}
function drawChart(log, days) {
  const chart = $("#chart"),
    point = $("#point"),
    readings = $("#readings");
  chart.replaceChildren();
  point.textContent = "";
  readings.replaceChildren();
  const samples = log.filter((p) => p.at >= now - days * DAY);
  const daily = dailyReadings(log, now, days);
  $("#caption").textContent =
    "Last reading per day · " +
    daily.length +
    " days observed · Drops can reflect a quota reset.";
  const renderRows = () => {
    if (!readings.closest("details").open || readings.childElementCount) return;
    for (const p of samples.slice().reverse())
      cells(
        readings,
        stamp(p.at),
        pct(p.used),
        pct(100 - p.used),
        p.end ? stamp(p.end) : "—",
      );
  };
  readings.closest("details").ontoggle = renderRows;
  renderRows();
  if (!daily.length) {
    add(
      chart,
      "p",
      "No readings in this period. Refresh AI Meter to start collecting usage.",
    );
    return;
  }
  function svgNode(parent, name, attrs, text) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text != null) el.textContent = text;
    parent.append(el);
    return el;
  }
  const svg = svgNode(chart, "svg", {
    viewBox: "0 0 940 246",
    role: "group",
    "aria-label": "Percentage used by date",
  });
  const start = now - days * DAY,
    x = (t) => 60 + (850 * (t - start)) / (now - start),
    y = (v) => 204 - 1.84 * v;
  for (const v of [0, 25, 50, 75, 100]) {
    svgNode(svg, "line", {
      x1: 60,
      x2: 910,
      y1: y(v),
      y2: y(v),
      stroke: "#dce8e4",
      "stroke-dasharray": "4 4",
    });
    svgNode(svg, "text", { x: 46, y: y(v) + 4, "text-anchor": "end" }, v + "%");
  }
  for (let j = 0; j <= 5; j++) {
    const t = start + (j * (now - start)) / 5;
    svgNode(
      svg,
      "text",
      { x: x(t), y: 231, "text-anchor": "middle" },
      short(t),
    );
  }
  daily.forEach((p, j) => {
    const prev = daily[j - 1];
    if (
      prev &&
      p.at - prev.at < 1.8 * DAY &&
      p.end &&
      prev.end &&
      Math.abs(p.end - prev.end) < 2 * HOUR
    )
      svgNode(svg, "line", {
        x1: x(prev.at),
        x2: x(p.at),
        y1: y(prev.used),
        y2: y(p.used),
        stroke: "#008367",
        "stroke-width": 2.5,
      });
  });
  daily.forEach((p) => {
    const text =
      stamp(p.at) +
      " · " +
      pct(p.used) +
      " used · " +
      pct(100 - p.used) +
      " left";
    const dot = svgNode(svg, "circle", {
      cx: x(p.at),
      cy: y(p.used),
      r: days > 90 ? 3 : 5,
      tabindex: 0,
      "aria-label": text,
    });
    dot.onmouseenter = dot.onfocus = () => (point.textContent = text);
    point.textContent = text;
  });
}
function usage() {
  const days = Number($("#range").value);
  drawChart(historyFor(+$("#provider").value), days);
  const list = $("#trends");
  list.replaceChildren();
  for (const i of ids) {
    const log = historyFor(i),
      { cycles, mean, delta } = cycleStats(log, now, days);
    const last = log.at(-1);
    const [name] = cells(
      list,
      "",
      last && last.at >= now - days * DAY
        ? pct(last.used) + " · " + short(last.at)
        : "—",
      cycles.length,
      pct(mean),
      delta == null
        ? "—"
        : (delta > 0 ? "+" : "") + Number(delta.toFixed(1)) + " pp",
    );
    add(name, "button", sites[i][0]).onclick = () => {
      $("#provider").value = i;
      usage();
      $("#provider").focus();
    };
  }
}
function finances() {
  const totals = new Map(),
    cards = $("#cards"),
    rows = $("#breakdown"),
    reminders = $("#reminders");
  for (const e of [cards, rows, reminders]) e.replaceChildren();
  for (const i of ids) {
    const plan = data["plan" + i] || {},
      c = plan.currency || "USD";
    const { mean, cycles } = cycleStats(historyFor(i), now, 90);
    const monthly = monthlyPrice(plan),
      unused = unusedValue(plan, mean);
    if (monthly != null) {
      const t = totals.get(c) || { total: 0, unused: 0, n: 0, covered: 0 };
      t.total += monthly;
      t.n++;
      if (unused != null) {
        t.unused += unused;
        t.covered++;
      }
      totals.set(c, t);
    }
    cells(
      rows,
      sites[i][0],
      money(monthly, c),
      mean == null
        ? "—"
        : pct(mean) +
            " · " +
            cycles.length +
            (cycles.length === 1 ? " cycle" : " cycles"),
      money(unused, c),
      plan.renewal || "—",
    );
  }
  for (const [c, t] of totals) {
    const card = add(cards, "div", "Monthly cost");
    card.className = "card";
    add(card, "strong", money(t.total, c));
    add(
      card,
      "div",
      t.covered
        ? money(t.unused, c) + " estimated unused / mo"
        : "Waiting for completed cycles",
    );
    add(
      card,
      "small",
      "Estimate covers " + t.covered + " of " + t.n + " priced plans",
    );
  }
  if (!totals.size) {
    const card = add(
      cards,
      "div",
      "Add a monthly or annual price with Edit plans to see your monthly spend.",
    );
    card.className = "card";
  }
  const due = upcoming(data, ids, now);
  if (!due.length)
    add(reminders, "p", "No renewals due in the next seven days.");
  for (const { i, days } of due) {
    const plan = data["plan" + i],
      row = add(reminders, "div");
    row.className = "reminder";
    add(row, "strong", sites[i][0]);
    add(row, "b", dueLabel(days));
    add(row, "span", plan.renewal);
    add(row, "button", "Mark renewed").onclick = async () => {
      const next = nextRenewal(plan);
      if (confirm("Move " + sites[i][0] + " to " + next + "?"))
        await db.set({ ["plan" + i]: { ...plan, renewal: next } });
    };
  }
}
function editPlans() {
  const fields = $("#fields");
  fields.replaceChildren();
  for (const i of ids) {
    const p = data["plan" + i] || {},
      row = add(fields, "fieldset");
    add(row, "legend", sites[i][0]);
    function control(label, key, options) {
      const el = add(add(row, "label", label), options ? "select" : "input");
      el.name = key + i;
      if (options)
        for (const [value, text] of options) el.add(new Option(text, value));
      if (p[key] != null) el.value = p[key];
      return el;
    }
    const price = control("Price per payment", "amount");
    price.type = "number";
    price.step = "0.01";
    price.min = "0";
    price.max = "999999999";
    const currency = control(
      "Currency",
      "currency",
      [
        "USD",
        "INR",
        "EUR",
        "GBP",
        "CAD",
        "AUD",
        "JPY",
        "BRL",
        "SGD",
        "CHF",
        "NZD",
        "MXN",
        "ZAR",
        "AED",
        "CNY",
        "HKD",
        "KRW",
        "SEK",
        "NOK",
        "DKK",
        "PLN",
        "IDR",
        "PHP",
        "MYR",
        "TRY",
        "TWD",
        "THB",
        "ILS",
      ].map((c) => [c, c]),
    );
    if (!p.currency)
      currency.value = navigator.language === "en-IN" ? "INR" : "USD";
    control("Billing", "term", [
      ["month", "Monthly"],
      ["year", "Annual"],
    ]);
    control("Next renewal", "renewal").type = "date";
  }
  $("#editor").showModal();
}
$("#plans").onsubmit = async (e) => {
  e.preventDefault();
  const f = new FormData(e.target),
    changes = {};
  for (const i of ids) {
    const renewal = f.get("renewal" + i),
      prev = data["plan" + i],
      amount = f.get("amount" + i);
    if (amount == null) continue;
    changes["plan" + i] = {
      amount: amount === "" ? null : Number(amount),
      term: f.get("term" + i),
      currency: f.get("currency" + i),
      renewal,
      anchor:
        renewal && prev?.renewal === renewal
          ? prev.anchor
          : renewal
            ? Number(renewal.slice(-2))
            : null,
    };
  }
  const active = await enabledProviders();
  for (const key of Object.keys(changes))
    if (!active.includes(Number(key.slice(4)))) delete changes[key];
  await db.set(changes);
  $("#editor").close();
  await load();
};
function show() {
  const costs = location.hash === "#costs";
  $("#empty").hidden = !!ids.length;
  $("#usage").hidden = costs || !ids.length;
  $("#costs").hidden = !costs || !ids.length;
  for (const a of document.querySelectorAll("nav a"))
    a.toggleAttribute("aria-current", a.hash === (costs ? "#costs" : "#usage"));
  if (ids.length) costs ? finances() : usage();
}
async function load() {
  data = await db.get(null);
  ids = await enabledProviders();
  now = Date.now();
  const provider = $("#provider"),
    selected = provider.value;
  provider.replaceChildren(...ids.map((i) => new Option(sites[i][0], i)));
  if (selected !== "" && ids.includes(+selected)) provider.value = selected;
  show();
}
$("#clear").onclick = async () => {
  if (
    confirm(
      "Clear all saved usage history? Current readings and plan details will stay.",
    )
  ) {
    await db.remove(sites.map((_, i) => "history" + i));
    await load();
  }
};
$("#settings").onclick = () => chrome.runtime.openOptionsPage();
$("#edit").onclick = editPlans;
$("#cancel").onclick = () => $("#editor").close();
$("#range").onchange = $("#provider").onchange = usage;
window.onhashchange = show;
chrome.storage.onChanged.addListener(load);
chrome.permissions.onAdded.addListener(load);
chrome.permissions.onRemoved.addListener(() => {
  $("#editor").close();
  load();
});
setInterval(() => {
  now = Date.now();
  show();
}, 60000);
load();
