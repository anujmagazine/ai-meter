// Only open the two navigation controls in an extension-created tab.
function readCopilot(i, url, openPanel) {
  if (location.href !== url || i !== 4) return null;
  const nav = document.querySelector(
    '[role="navigation"][aria-label="Copilot navigation"]',
  );
  if (!nav?.querySelector('[aria-label*="Work account" i]')) return null;
  const visible = (e) => e && e.getBoundingClientRect().width > 0;
  const meter = document.querySelector(
    '[role="dialog"] [role="progressbar"][aria-label="Your usage limit"]',
  );
  if (visible(meter)) {
    const panel = meter.closest('[role="dialog"]');
    const date = panel.innerText.match(
      /Limits reset on\s+(?:(\d{1,2})\s+([a-z]+)|([a-z]+)\s+(\d{1,2}))(?!\d)(?:[ ,]+(\d{4}))?/i,
    );
    const label =
      panel
        .querySelector('button[aria-label*="% remaining" i]')
        ?.getAttribute("aria-label") ||
      meter.getAttribute("aria-valuetext") ||
      "";
    const p = label.match(/(\d+(?:\.\d+)?)%\s+remaining/i);
    const credits = label.match(/([\d,]+)\s+credits?\b/i);
    if (!p || +p[1] > 100 || !date) return null;
    return {
      monthly: true,
      day: +(date[1] || date[4]),
      month: date[2] || date[3],
      year: +date[5] || null,
      left: +p[1],
      credits: credits ? Number(credits[1].replaceAll(",", "")) : null,
    };
  }
  if (!openPanel || document.querySelector('[role="dialog"]')) return null;
  const menu = nav.querySelector('button[aria-label="Settings and more"]');
  const usage = [...nav.querySelectorAll('[role="menuitem"]')].find(
    (e) => visible(e) && e.innerText.trim() === "Usage",
  );
  if (usage) {
    if (!usage.dataset.aiMeterClick) {
      usage.dataset.aiMeterClick = "1";
      usage.click();
    }
  } else if (
    visible(menu) &&
    menu.getAttribute("aria-expanded") !== "true" &&
    !menu.dataset.aiMeterClick
  ) {
    menu.dataset.aiMeterClick = "1";
    menu.click();
  }
  return null;
}
defineProvider(4, {
  name: "Copilot Work",
  url: "https://copilot.cloud.microsoft/plugins?auth=2",
  home: "https://copilot.cloud.microsoft/?auth=2",
  wait: 50000,
  monthly: true,
  read: readCopilot,
  meter: {
    selector:
      '[role="dialog"] [role="progressbar"][aria-label="Your usage limit"]',
    account:
      '[role="navigation"][aria-label="Copilot navigation"] [aria-label*="Work account" i]',
  },
});
