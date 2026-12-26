# AI Meter

**Make the most of every AI subscription.**

Track remaining capacity, anticipate resets, discover underused subscriptions and choose which AI to use next. Open **Insights** for usage charts, subscription costs and upcoming renewals. Open **Ideas** for a weekly shortlist based on your available capacity and the goal you choose.

See which AI allowance resets next and how much you still have. AI Meter puts ChatGPT Work, Claude, Gemini, Grok and Microsoft Copilot Work in one Chrome toolbar popup. Choose just the services you use.

**[Download AI Meter](https://github.com/anujmagazine/ai-meter/releases/latest)** · [Installation](#install-in-chrome) · [Troubleshooting](#troubleshooting) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md)

<p align="center">
  <img src="docs/popup.png" width="454" alt="AI Meter popup with sample readings. Claude has 65% left and is marked Use urgently, ChatGPT Work is Underutilized, Gemini and Copilot Work are On track and Grok is marked Conserve.">
</p>
<p align="center"><sub>Sample readings</sub></p>

For example, if you have 65% of your Claude allowance left with 10 hours until reset, the popup marks it **Use urgently**. If Gemini has 50% left halfway through its cycle, it shows **On track**. AI Meter never submits prompts or moves conversations between services.

## Put spare capacity to work

1. Select **Ideas** in the popup or **Insights → Ideas**. Refresh the popup first if readings are old.
2. Type a focus such as “preparing a workshop on remote collaboration”, select **Save focus** and choose 5, 15 or 30 minutes. Set a provider filter if you already know which tool you want.
3. Review the first pick, reset time and starter prompt. Try **Another idea** to cycle through alternatives. **Copy prompt** and the provider link are separate actions. Review the prompt before pasting it.
4. Select **Feature library** to browse established tools and dated updates for enabled providers. Follow the feature names to official documentation. Plan availability, work policies and separate feature quotas vary.

Picks rotate on Mondays in local time. AI Meter filters out stale readings, blocked sessions, conserve warnings, allowances below 15% and tasks longer than the time to reset. It prioritizes spare capacity, simple English keyword matches, earlier resets and lower historical utilization in that order. Time estimates describe your involvement. AI Meter cannot predict how many credits a task will consume.

The bundled [catalog](extension/ideas.json) ships with releases. Weekly rotation runs offline. To contribute, add a sourced feature with a provider index from core.js, an update date or null, a short starting instruction and tasks in the form `[minutes, title, prompt]`. Use `{goal}` for the local focus. Run `node --test tests/*.cjs` before submitting.

## Install in Chrome

You need desktop Chrome, an account with a visible usage meter on at least one supported site and permission to load unpacked extensions. The readers currently expect **English dashboard labels**. No API keys, build tools or separate AI Meter account are required.

1. Open the [latest release](https://github.com/anujmagazine/ai-meter/releases/latest). Under **Assets**, download the ZIP whose name starts with **ai-meter-v**.
2. Extract the ZIP to a permanent folder. On Windows, right-click the ZIP and choose **Extract All**. Keep the extracted files in place while the extension is installed.
3. In the Chrome profile where you use your AI accounts, open `chrome://extensions/` and turn on **Developer mode**.
4. Click **Load unpacked**. Select the **extension** folder that directly contains `manifest.json`. If you downloaded GitHub’s source archive instead, open the extracted project first, then select its **extension** subfolder.
5. Click Chrome’s puzzle-piece icon and pin **AI Meter**.

If your organization blocks unpacked extensions, ask your administrator about approved installation options.

## Configure your first check

1. Sign in to one of the dashboards below. Confirm that you can see your allowance there.
2. Open **Providers** from the AI Meter popup if the setup page did not open automatically.
3. Check the provider you want. Chrome will ask for access to that website. Review the domain and approve it if you want AI Meter to read that dashboard. Repeat only for the services you use.
4. Click **Refresh selected providers**. Open the toolbar popup to follow the check. Allow up to two minutes when checking all five sites.
5. Compare the result against the provider’s page. AI Meter shows **remaining** capacity, so 30% used appears as 70% left. Click a provider name to open its source.

**You can close the provider tabs.** Keep a regular Chrome window open and stay signed in. AI Meter opens up to two inactive tabs at once. You may see them briefly in your tab strip and history. If you select one, AI Meter leaves it open.

### Supported dashboards

| Provider | What AI Meter reads | Where to check |
| --- | --- | --- |
| ChatGPT Work | Weekly and five-hour plan allowances. Ordinary ChatGPT conversations may be excluded. | [Plan limits](https://chatgpt.com/settings/usage?tab=overview) |
| Claude | This week and current session | [Usage settings](https://claude.ai/new#settings/usage) |
| Gemini | Weekly limit and current usage | [Usage limits](https://gemini.google.com/usage) |
| Grok | Weekly included usage on grok.com. Coverage of activity on X can vary. | [Usage](https://grok.com/?_s=usage) |
| Microsoft Copilot Work | Monthly work credits and percentage remaining. A shared allowance may include group activity. | [Copilot Work](https://copilot.cloud.microsoft/plugins?auth=2) → sidebar **Settings and more** → **Usage** |

Copilot Work is experimental. AI Meter looks for the work account indicator and opens the Usage panel. Personal Microsoft accounts and GitHub Copilot are outside this reader’s scope. Microsoft can delay credit reporting. When only a reset date is shown, pacing assumes local midnight and a monthly cycle.

### Automatic refresh

The default is **Hourly**. In the popup, change **Auto-refresh** to 15 minutes, 30 minutes, one hour, three hours or **Off**. Off pauses scheduled checks. A check already running can finish. You can still click **Refresh** or a provider link.

To test it, choose **Every 15 min**, leave Chrome open and check back after 15–17 minutes without pressing Refresh. Look at **Last scheduled check**. For example, **2/2** means both selected dashboards returned readings during that check. A manual refresh has its own timestamp. Sleep and browser throttling can delay checks.

### Reading the colors

The bar length is the percentage left. The label compares that percentage with the share of the current cycle still to go. Hover over a label for details.

| Label | Rule |
| --- | --- |
| 🔴 Use urgently | At least 25% left with 24 hours or less to go |
| 🟠 Underutilized | At least 15 percentage points more quota than time left |
| 🟢 On track | Difference under 15 percentage points in either direction |
| 🔵 Conserve | At least 15 percentage points less quota than time left |
| ⚪ Unavailable, exhausted or session full | Missing reset, stale reading, failed check or a depleted allowance |

Urgency takes precedence over normal pacing. The top suggestion picks the earliest reset among urgent and underutilized providers. The toolbar badge shows an urgent percentage or an exclamation mark if a check was incomplete. A percentage from one service does not translate into a fixed number of prompts on another.

## Explore Insights

### Usage history

Click **Insights → Usage history**. Select a provider and a 7, 30, 90 or 180 day window. The popup shows capacity **left**. The chart shows capacity **used** at the last observation each day. Hover or focus a point for details. Expand **View readings** to check individual observations.

History starts with your first successful refresh on this version. AI Meter keeps the latest reading per hour, preserving changes to the reset cycle. It cannot reconstruct prior usage. The chart breaks lines at resets and gaps in coverage. Completed cycles qualify for comparisons when a reading falls in the six hours before reset. The last such reading represents the cycle. Two qualifying cycles are needed for a change in percentage points.

### Costs and renewals

1. Open **Insights**. **Costs & renewals** opens first. Select **Edit plans**.
2. Enter each price, currency, monthly or annual billing interval and next payment date. Leave unknown prices blank. Renewal dates can be entered independently. Click **Save plans**.
3. Choose **Show totals in** for a single monthly and annual total. The default is the first priced plan’s currency. Original bills stay visible. Annual prices are divided by 12. Full precision is kept until display. Quota reset dates and billing dates are independent.
4. Check the toolbar popup for reminders starting seven days before renewal. **Mark renewed** moves the local date forward one billing period. It never initiates a payment. No browser notifications are sent.

When conversion is needed, AI Meter checks [ExchangeRate-API](https://www.exchangerate-api.com) for a daily USD-based reference table while the costs tab is open. This is a dated estimate. The actual card rate and fees may differ. **Refresh rates** checks on demand. Turn off **Daily updates** to pause automatic requests. **Edit rates** overrides a currency pair until you clear the field. When offline, the last available rate and its publication time stay visible. Without a rate for every priced plan, the combined total stays blank.

For example, a $120 annual plan costs $10 per month. If the average usage across qualifying cycles in the last 90 days is 60%, the estimated unused share is $4 per month. The dashboard shows how many priced plans have enough data. This estimate assumes a proportional relationship between cost and quota, uses the current price and may miss activity close to reset. Bundled benefits and the value of individual tasks can matter more than usage. No usage data means no estimate.

**Clear history** removes recorded samples across providers while retaining current readings and plan information. Disabling a provider removes that provider’s history, current reading and plan details. Avoid mixing multiple accounts for the same provider in one Chrome profile.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| Chrome cannot find the manifest | Extract the ZIP and select the directory containing `manifest.json`, one level below the project root. |
| No rows appear | Open **Providers**, select a site and allow access. Check the extension’s site access in Chrome if a permission was declined. |
| A row is gray or shows a saved value | Read the cause and suggested fix under the row, then click **Refresh**. If it repeats, select **Copy report** and [open an issue](https://github.com/anujmagazine/ai-meter/issues/new?template=reading-problem.yml). |
| Grok or Copilot stays blank | Click the row’s name and keep the new tab visible for up to a minute. For Copilot, verify the work account and open **Usage** if needed. Reopen the popup. |
| A number looks wrong after switching accounts | Refresh after switching. Saved values are per browser profile and provider. Use separate Chrome profiles to keep accounts separate. |
| Scheduled checks are missing | Check that the interval is enabled, Chrome is awake and a regular window is open. Select the interval again to restart the timer. |

This is an independent beta. Plan availability, login redirects, locale and site redesigns can affect readings. Treat the provider dashboard as authoritative. To report a problem, select **Copy report** in the popup, check the text and paste it into an [issue](https://github.com/anujmagazine/ai-meter/issues/new?template=reading-problem.yml). Nothing is sent automatically. The report lists the provider, cause, page language, versions and date. It leaves out page text and usage figures. Please omit account identifiers, chat content, access tokens and private screenshots.

## Update or uninstall

Unpacked installs need manual updates. Download the latest release, extract it separately, then replace the files **inside the existing extension folder**. At `chrome://extensions/`, click **Reload** on AI Meter. Recheck **Providers** after an update, especially if upgrading from a version before 0.3.0.

Uncheck a provider to revoke its optional site permission and remove its saved readings and plan details. To uninstall, choose **Remove** on the AI Meter card at `chrome://extensions/`.

## Privacy and development

AI Meter runs its analytics locally with no telemetry or backend. It stores readings and preferences locally in Chrome. The provider sites receive normal signed-in visits. See [Privacy and permissions](PRIVACY.md) before enabling a site.

Developers can clone this repository and load the `extension` folder directly. Run `node --test tests/*.cjs` with Node.js 22 or newer. See [Contributing](CONTRIBUTING.md) for fixture tests and a manual test checklist.

Released under the [MIT License](LICENSE). This community project is independent of the listed providers.
