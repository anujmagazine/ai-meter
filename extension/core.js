// Each file in readers/ adds one provider. Its number is a storage key, so never
// reuse or reorder numbers.
const sites = [];
const rules = [];
function defineProvider(i, { name, url, ...rule }) {
  sites[i] = [name, url];
  rules[i] = rule;
}
function monthlyReading(row, at) {
  const month =
    "january february march april may june july august september october november december"
      .split(" ")
      .indexOf(row.month.toLowerCase());
  if (month < 0 || row.day < 1 || row.day > 31) return null;
  const today = new Date(at);
  let year = row.year || today.getFullYear();
  if (!row.year && month < today.getMonth()) year++;
  const end = new Date(year, month, row.day);
  if (end.getMonth() !== month || +end <= at || +end - at > 32 * 86400000)
    return null;
  const start = new Date(
    year,
    month - 1,
    Math.min(row.day, new Date(year, month, 0).getDate()),
  );
  // Keep the existing storage key for the primary allowance.
  return {
    at,
    monthly: true,
    credits: row.credits,
    week: { left: row.left, end: +end, start: +start },
  };
}
// Self-contained for scripting.executeScript. Only quota values leave the page.
function readPage(i, url, openPanel, meter) {
  if (location.href !== url) return null;
  const rows = {};
  for (const e of document.querySelectorAll(
    "div,span,p,strong,h3,button,label",
  )) {
    if (e.childElementCount > 5 || !e.getBoundingClientRect().width) continue;
    const label = e.innerText
      .trim()
      .replace(/[^a-z0-9 -]/gi, "")
      .trim()
      .toLowerCase();
    const key =
      label === meter.week
        ? "week"
        : meter.session && label === meter.session
          ? "session"
          : null;
    if (!key || rows[key]) continue;
    let n = e;
    for (let depth = 0; n && depth < 9; depth++, n = n.parentElement) {
      const s = n.innerText;
      if (s.length > 500) break;
      if (!s.includes("%") || !/Resets|Starts with/i.test(s)) continue;
      if (
        /(?:current session|current usage|5-hour limit)[\s\S]*(?:weekly limit|this week)/i.test(
          s,
        )
      )
        break;
      const p = s.match(
        /(?:^|\s)(\d{1,3}(?:\.\d+)?)\s*%\s*(used|left|remaining)?/i,
      );
      if (!p || +p[1] > 100 || (!p[2] && !meter.bareIsUsed)) break;
      const left = /left|remaining/i.test(p[2]) ? +p[1] : 100 - p[1];
      const reset = s.match(/Resets\s+([^\n%]{1,55})/i)?.[1]?.trim() || "";
      rows[key] = { left: Math.round(left * 10) / 10, reset };
      break;
    }
  }
  return rows.week ? rows : null;
}
// Self-contained for scripting.executeScript. Explains a failed read with a fixed
// code and the page language. It never returns page text.
function diagnosePage(i, url, openPanel, meter) {
  const tag = document.documentElement.lang || "";
  const lang = /^[a-z]{2,3}(-[a-z0-9]{2,8}){0,2}$/i.test(tag) ? tag : "";
  const say = (code) => ({ code, lang });
  if (location.href !== url) return say("moved");
  const some = (selector, test = () => true) =>
    [...document.querySelectorAll(selector)].some(
      (e) => e.getBoundingClientRect().width > 0 && test(e),
    );
  const text = (e) =>
    (e.innerText || "")
      .replace(/[^a-z0-9 -]/gi, "")
      .trim()
      .toLowerCase();
  if (
    meter.selector
      ? some(meter.selector)
      : some(
          "div,span,p,strong,h3,button,label",
          (e) => e.childElementCount <= 5 && text(e) === meter.week,
        )
  )
    return say("no_value");
  if (
    /^just a moment/i.test(document.title) ||
    some('iframe[src*="challenges.cloudflare.com"]')
  )
    return say("challenge");
  if (
    some(
      'input[type="password"],a[href*="/login"],a[href*="/signin"],a[href*="ServiceLogin"]',
    ) ||
    some("a,button", (e) => /^(log|sign) ?in$/.test(text(e)))
  )
    return say("signed_out");
  if (
    document.readyState === "loading" ||
    (document.body?.innerText || "").trim().length < 40
  )
    return say("loading");
  if (lang && !/^en\b/i.test(lang)) return say("language");
  if (meter.account && !some(meter.account)) return say("account");
  return say("no_label");
}
// Dashboard clocks are local to the browser. Relative times are approximate.
function deadline(raw, now) {
  const s = raw.toLowerCase().replace(/\s+/g, " ").trim();
  if (s.startsWith("in ")) {
    let mins = 0;
    for (const [, num, u] of s.matchAll(/(\d+)\s*([dhm])/g))
      mins += num * { d: 1440, h: 60, m: 1 }[u];
    return mins > 0 && mins <= 11520 ? now + mins * 60000 : null;
  }
  const clock = s.match(/(\d{1,2}):(\d\d)\s*(am|pm)?/);
  if (!clock || +clock[2] > 59 || +clock[1] > (clock[3] ? 12 : 23)) return null;
  const d = new Date(now);
  d.setHours(
    clock[3] ? (+clock[1] % 12) + (clock[3] === "pm" ? 12 : 0) : +clock[1],
    +clock[2],
    0,
    0,
  );
  // Accept "Jan 1" and "1 Jan" without mistaking a year or clock for the day.
  const monthFirst = s.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?![\d:])/,
  );
  const dayFirst = s.match(
    /(?<![\d:])(\d{1,2})\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/,
  );
  const date = monthFirst || (dayFirst && [null, dayFirst[2], dayFirst[1]]);
  // An unread date must not fall through to today or tomorrow.
  if (
    !date &&
    /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\d[/-]\d/.test(s)
  )
    return null;
  const day = s.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/);
  if (date) {
    d.setMonth(
      "jan feb mar apr may jun jul aug sep oct nov dec"
        .split(" ")
        .indexOf(date[1]),
      +date[2],
    );
    if (+d < now - 300 * 86400000) d.setFullYear(d.getFullYear() + 1);
  } else if (day) {
    d.setDate(
      d.getDate() +
        (("sun mon tue wed thu fri sat".split(" ").indexOf(day[1]) -
          d.getDay() +
          7) %
          7),
    );
    if (+d < now - 60000) d.setDate(d.getDate() + 7);
  } else if (
    s.includes("tomorrow") ||
    (+d < now - 60000 && !s.includes("today"))
  )
    d.setDate(d.getDate() + 1);
  return +d > now && +d - now <= 8 * 86400000 ? +d : null;
}
function normalize(rows, at) {
  const result = { at };
  for (const key of ["week", "session"]) {
    const r = rows[key];
    if (r)
      result[key] = {
        left: r.left,
        end: deadline(r.reset, at),
        idle: key === "session" && !r.reset && r.left === 100,
      };
  }
  // Keep only the shape of an unreadable reset, such as "9 aaa, 9:99 aa".
  if (rows.week?.reset && !result.week.end)
    result.problem = {
      code: "reset",
      shape: rows.week.reset
        .replace(/\p{L}/gu, "a")
        .replace(/\p{N}/gu, "9")
        .slice(0, 40),
    };
  return result;
}
function fresh(r, now, period) {
  return (
    r?.week &&
    !r.error &&
    now - r.at <= Math.max(60, period * 1.5) * 60000 &&
    (!r.week.end || r.week.end > now)
  );
}
function pace(r, now, period = 60) {
  if (!fresh(r, now, period) || !r.week.end)
    return [
      "Unavailable",
      "#687482",
      "Refresh to check the allowance and reset.",
    ];
  const { left, end } = r.week;
  const hours = (end - now) / 3600000;
  const timeLeft = Math.min(
    100,
    ((end - now) * 100) / (r.monthly ? end - r.week.start : 168 * 3600000),
  );
  const gap = left - timeLeft;
  const why =
    left +
    "% of quota left with " +
    Math.round(timeLeft) +
    "% of the " +
    (r.monthly ? "month" : "week") +
    " remaining.";
  if (left === 0) return ["Exhausted", "#687482", "Allowance used up."];
  if (r.session?.left === 0 && (!r.session.end || r.session.end > now))
    return [
      "Session full",
      "#687482",
      "Wait for the session to reset or refresh the reading.",
    ];
  if (hours <= 24 && left >= 25) return ["Use urgently", "#bc253b", why];
  if (gap >= 15) return ["Underutilized", "#b74e00", why];
  if (gap <= -15) return ["Conserve", "#225dc1", why];
  return ["On track", "#007858", why];
}
function originFor(i) {
  return new URL(sites[i][1]).origin + "/*";
}
async function enabledProviders() {
  const flags = await Promise.all(
    sites.map((_, i) =>
      chrome.permissions.contains({ origins: [originFor(i)] }),
    ),
  );
  return sites.map((_, i) => i).filter((i) => flags[i]);
}
function pick(data, now, enabled = sites.map((_, i) => i)) {
  return enabled
    .filter((i) => {
      const r = data[i];
      return ["Use urgently", "Underutilized"].includes(
        pace(r, now, data.period ?? 60)[0],
      );
    })
    .sort((a, b) => data[a].week.end - data[b].week.end)[0];
}
