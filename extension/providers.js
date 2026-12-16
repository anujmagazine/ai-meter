const rows = document.querySelector("#rows"),
  syncButton = document.querySelector("#sync"),
  statusLine = document.querySelector("#status");
const inputs = sites.map(([name, url], i) => {
  const label = document.createElement("label"),
    box = document.createElement("input"),
    host = document.createElement("small");
  host.textContent = new URL(url).hostname;
  box.type = "checkbox";
  box.disabled = true;
  label.append(box, name, host);
  rows.append(label);
  box.onchange = async () => {
    box.disabled = true;
    const grant = box.checked;
    const details = { origins: [originFor(i)] };
    try {
      if (grant) await chrome.permissions.request(details);
      else await chrome.permissions.remove(details);
      const ok = await chrome.permissions.contains(details);
      statusLine.textContent =
        ok === grant
          ? name + (ok ? " enabled." : " disabled.")
          : "Permission unchanged. Check Chrome site access.";
    } catch {
      statusLine.textContent =
        "Chrome could not change site access. Check extension permissions.";
    } finally {
      await refreshChoices();
    }
  };
  return box;
});
async function refreshChoices() {
  const ids = await enabledProviders();
  inputs.forEach((box, i) => {
    box.checked = ids.includes(i);
    box.disabled = false;
  });
  syncButton.disabled = !ids.length;
  return ids;
}
syncButton.onclick = async () => {
  await chrome.runtime.sendMessage({ refresh: true });
  statusLine.textContent =
    "Check the AI Meter toolbar popup for progress and results.";
};
refreshChoices().then((ids) => {
  if (ids.length)
    statusLine.textContent = "Selections are saved automatically.";
});
chrome.permissions.onRemoved.addListener(refreshChoices);
chrome.permissions.onAdded.addListener(refreshChoices);
