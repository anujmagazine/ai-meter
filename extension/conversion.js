const fxSelect = document.querySelector("#displayCurrency");
const localFx = globalThis.aiMeterLocalRates || null;
let fetching = false,
  failed = false,
  retryAfter = 0;
for (const c of currencies) fxSelect.add(new Option(c, c));
function displayCurrency() {
  return (
    data.displayCurrency ||
    globalThis.aiMeterLocalCurrency ||
    ids.map((i) => data["plan" + i]).find((p) => p?.amount != null)?.currency ||
    "USD"
  );
}
function currentRates() {
  return (data.fx?.at || 0) >= (localFx?.at || 0) ? data.fx : localFx;
}
async function refreshRates(force = false) {
  const prev = currentRates(),
    time = Date.now();
  if (
    fetching ||
    (!force && (data.fxOff || time < retryAfter || time < prev?.next))
  )
    return;
  fetching = true;
  failed = false;
  $("#refreshRates").disabled = true;
  $("#rateStatus").textContent = "Checking reference rates…";
  try {
    const fx = await downloadRates();
    if (prev && fx.at < prev.at) throw Error("Older snapshot");
    retryAfter = time + 3600000;
    await db.set({ fx });
    data.fx = fx;
  } catch {
    failed = true;
    retryAfter = time + 900000;
  } finally {
    fetching = false;
    $("#refreshRates").disabled = false;
    show();
  }
}
function drawTotals(items) {
  const target = displayCurrency(),
    snap = currentRates(),
    manual = data.manualRates || {};
  const totals = combined(items, target, snap, manual),
    cards = $("#cards");
  const others = [...new Set(items.map((row) => row.c))].filter(
    (c) => c !== target,
  );
  const automatic = others.filter((c) => !manual[c + "-" + target]);
  fxSelect.value = target;
  $("#convertedHead").textContent = target + " / mo";
  $("#fxPanel").hidden = !others.length;
  $("#autoRates").checked = !data.fxOff;
  if (!items.length) {
    add(
      cards,
      "div",
      "Enter a price in Edit plans to calculate your monthly spend.",
    ).className = "card";
    return;
  }
  function card(title, value, note) {
    const box = add(cards, "div", title);
    box.className = "card";
    add(box, "strong", money(value, target));
    add(box, "small", note);
  }
  const n = items.length;
  const missing = totals.missing.length;
  const note = missing
    ? "Missing rates for " + totals.missing.join(", ")
    : n + " priced " + (n === 1 ? "plan" : "plans") + " · " + target;
  card("Total monthly cost", totals.total, note);
  card("Annual cost", totals.annual, "Based on current prices");
  card(
    "Estimated unused / month",
    totals.unused,
    missing
      ? "Waiting for rates"
      : totals.covered
        ? "Based on " + totals.covered + " of " + n + " priced plans"
        : "Waiting for completed cycles",
  );
  if (!others.length) return;
  const fmt = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 9 });
  $("#ratePairs").textContent = others
    .map((c) => {
      const r = multiplier(c, target, snap, manual);
      return (
        "1 " +
        c +
        " = " +
        (r ? fmt.format(r) + " " + target : "—") +
        (manual[c + "-" + target] ? " (manual)" : "")
      );
    })
    .join("   ·   ");
  const date = snap
    ? new Date(snap.at).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";
  $("#rateStatus").textContent = !automatic.length
    ? "Using your manual rates."
    : fetching
      ? "Checking reference rates…"
      : (failed ? "Refresh failed. " : "") +
        (snap
          ? (Date.now() > snap.next ? "Last available" : "Published") +
            " · " +
            date
          : "No reference rate yet.") +
        (data.fxOff ? " Daily checks paused." : "");
  if (automatic.length) refreshRates();
}
fxSelect.onchange = async () => {
  await db.set({ displayCurrency: fxSelect.value });
  await load();
};
$("#refreshRates").onclick = () => refreshRates(true);
$("#autoRates").onchange = async (e) => {
  await db.set({ fxOff: !e.target.checked });
  await load();
};
$("#overrides").onclick = () => {
  const target = displayCurrency(),
    fields = $("#overrideFields");
  fields.replaceChildren();
  const sources = new Set(
    ids
      .map((i) => data["plan" + i])
      .filter((p) => p?.amount != null)
      .map((p) => p.currency),
  );
  sources.delete(target);
  for (const c of sources) {
    const label = add(fields, "label", "1 " + c + " in " + target);
    const input = add(label, "input");
    input.type = "number";
    input.min = "0.000000001";
    input.max = "1000000000";
    input.step = "any";
    input.name = c + "-" + target;
    input.value = data.manualRates?.[input.name] || "";
    input.placeholder = "Automatic";
  }
  $("#rateEditor").showModal();
};
$("#closeRates").onclick = () => $("#rateEditor").close();
$("#rateForm").onsubmit = async (e) => {
  e.preventDefault();
  const manualRates = { ...data.manualRates };
  for (const [k, v] of new FormData(e.target)) {
    if (v === "") delete manualRates[k];
    else manualRates[k] = Number(v);
  }
  await db.set({ manualRates });
  $("#rateEditor").close();
  await load();
};
