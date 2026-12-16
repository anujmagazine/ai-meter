// All reference rates use a single USD base. Never send plan data.
const RATE_URL = "https://open.er-api.com/v6/latest/USD";
const currencies =
  "USD INR EUR GBP CAD AUD JPY BRL SGD CHF NZD MXN ZAR AED CNY HKD KRW SEK NOK DKK PLN IDR PHP MYR TRY TWD THB ILS".split(
    " ",
  );
function rateSnapshot(raw, now) {
  const at = Number(raw?.time_last_update_unix) * 1000,
    next = Number(raw?.time_next_update_unix) * 1000;
  if (
    raw?.base_code !== "USD" ||
    raw.rates?.USD !== 1 ||
    !Number.isFinite(at) ||
    at <= 0 ||
    at > now + 300000 ||
    !Number.isFinite(next) ||
    next <= at ||
    next > at + 3 * 86400000
  )
    return null;
  const rates = {};
  for (const key of currencies) {
    const value = raw.rates[key];
    if (Number.isFinite(value) && value > 0) rates[key] = value;
  }
  if (!rates.INR) return null;
  return { at, next, rates };
}
function multiplier(from, to, snapshot, manual = {}) {
  if (from === to) return 1;
  const pair = manual[from + "-" + to];
  if (Number.isFinite(pair) && pair > 0) return pair;
  const a = snapshot?.rates[from],
    b = snapshot?.rates[to];
  return a > 0 && b > 0 ? b / a : null;
}
function combined(items, target, snapshot, manual = {}) {
  let total = 0,
    unused = 0,
    covered = 0;
  const missing = new Set();
  for (const row of items) {
    const rate = multiplier(row.c, target, snapshot, manual);
    if (!rate) {
      missing.add(row.c);
      continue;
    }
    total += row.monthly * rate;
    if (row.unused != null) {
      unused += row.unused * rate;
      covered++;
    }
  }
  return {
    total: missing.size ? null : total,
    annual: missing.size ? null : total * 12,
    unused: missing.size || !covered ? null : unused,
    covered,
    missing: [...missing],
  };
}
async function downloadRates() {
  const res = await fetch(RATE_URL, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error("Rate service unavailable");
  const snapshot = rateSnapshot(await res.json(), Date.now());
  if (!snapshot) throw Error("Invalid rate feed");
  return snapshot;
}
