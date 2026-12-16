const HOUR = 3600000,
  DAY = 24 * HOUR,
  RETENTION = 180;
function appendSample(log = [], r, now = Date.now()) {
  const rows = log.filter((p) => p.at >= now - RETENTION * DAY);
  if (
    r?.error ||
    !Number.isFinite(r?.week?.left) ||
    r.at <= 0 ||
    r.at > now ||
    r.at < now - RETENTION * DAY
  )
    return rows;
  const p = {
    at: r.at,
    end: r.week.end || null,
    used: Math.round((100 - r.week.left) * 10) / 10,
  };
  const last = rows.at(-1);
  if (last && last.at >= p.at) return rows;
  if (
    last &&
    Math.floor(last.at / HOUR) === Math.floor(p.at / HOUR) &&
    Math.abs(last.end - p.end) < 2 * HOUR
  )
    rows.pop();
  rows.push(p);
  return rows;
}
// Relative dashboard timestamps can drift as displayed hours round down.
function cycleStats(log, now, days) {
  const cutoff = now - days * DAY;
  const cycles = [];
  for (const p of log) {
    if (
      !p.end ||
      p.at >= p.end ||
      p.end > now ||
      p.end < cutoff ||
      p.end - p.at > 6 * HOUR
    )
      continue;
    const prev = cycles.at(-1);
    if (prev && Math.abs(prev.end - p.end) < 2 * HOUR) cycles.pop();
    cycles.push(p);
  }
  const mean = cycles.length
    ? cycles.reduce((s, p) => s + p.used, 0) / cycles.length
    : null;
  const delta =
    cycles.length >= 2 ? cycles.at(-1).used - cycles.at(-2).used : null;
  return { cycles, mean, delta };
}
function dailyReadings(log, now, days) {
  const daily = new Map();
  for (const p of log)
    if (p.at >= now - days * DAY && p.at <= now)
      daily.set(new Date(p.at).toDateString(), p);
  return Array.from(daily.values());
}
function monthlyPrice(plan) {
  return plan.amount == null
    ? null
    : plan.amount / (plan.term === "year" ? 12 : 1);
}
function unusedValue(plan, mean) {
  const cost = monthlyPrice(plan);
  return mean == null || cost == null ? null : (cost * (100 - mean)) / 100;
}
function daysUntil(date, now) {
  if (!date) return null;
  const d = new Date(now);
  return (
    (Date.parse(date + "T00:00:00Z") -
      Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) /
    DAY
  );
}
function upcoming(data, ids, now) {
  return ids
    .map((i) => ({ i, days: daysUntil(data["plan" + i]?.renewal, now) }))
    .filter((x) => x.days !== null && x.days <= 7)
    .sort((a, b) => a.days - b.days);
}
function dueLabel(days) {
  return days < 0
    ? "Review past date"
    : days === 0
      ? "Due today"
      : days === 1
        ? "Due tomorrow"
        : "Due in " + days + " days";
}
function nextRenewal(plan) {
  const [y, m, d] = plan.renewal.split("-").map(Number);
  const month = m - 1 + (plan.term === "year" ? 12 : 1);
  const last = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, month, Math.min(plan.anchor || d, last)))
    .toISOString()
    .slice(0, 10);
}
