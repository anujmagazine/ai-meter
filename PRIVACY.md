# Privacy and permissions

AI Meter runs in Chrome. There is no AI Meter server, analytics service or remote script. Each provider still receives ordinary page requests from your signed-in browser, and those visits can appear in browser history or organizational logs.

## Ideas

Ideas uses enabled providers, readings, usage history and an optional focus stored in this Chrome profile. Replace the focus by saving a new one or clear the field and save to restore generic wording. The catalog is bundled. Matching never reads chats, mail or browsing history. Copying places a prompt on the system clipboard. Links open provider sites without attaching your focus or prompt.

## Currency conversion

When a conversion is needed, Costs & renewals makes a public request to [ExchangeRate-API](https://www.exchangerate-api.com) for the same USD-based table for all users. The service receives network information such as your IP address. AI Meter omits credentials and the referrer and sends no plan prices, selected currencies, account details or usage. Rates, the display currency and manual overrides are saved locally. Disable **Daily updates** to pause automatic requests. **Refresh rates** still works on demand.

## Problem reports

When a check fails, AI Meter saves a short cause code, the page’s language setting and the time with that provider’s reading. If a reset time can’t be read, it also saves its shape, with every letter replaced by “a” and every digit by “9”. **Copy report** places these on your clipboard with the provider name, whether it worked before, and the AI Meter, browser and operating system names and versions. It leaves out page text, account details and usage figures. Nothing is sent unless you paste it somewhere.

## Permissions

- **Optional site access** is requested separately for chatgpt.com, claude.ai, gemini.google.com, grok.com and copilot.cloud.microsoft. Chrome grants access at the site level. The readers check for the configured dashboard URL before extracting a meter. Enable only sites you trust the extension to access.
- **Scripting** lets a reader inspect rendered page text and accessibility attributes. Copilot also requires opening the work account’s settings menu and Usage dialog. The reader can encounter other text on the page while finding a quota row. It returns numeric usage and reset information. It does not save page contents, conversations, cookies or credentials.
- **Storage** keeps each provider’s latest reading, reset times, sync results, timer preferences and optional prices, currencies, billing intervals and renewal dates in the local Chrome profile. There is no separate account or cloud sync. Anyone using the same profile may see these values.
- **Alarms** schedules checks. Chrome’s tab and window APIs open temporary inactive tabs in a regular window. Selecting a temporary tab can leave it open. Dashboard links open visible tabs. Opening Grok’s usage page can also refresh its row when auto-refresh is off.

Usage history includes timestamps, percent used and reset times. The chart covers up to 180 days. Older entries are pruned when new readings are saved for that provider. Use **Insights → Clear history** to remove all samples. Disabling a provider deletes its saved readings and plan details. There is no billing integration or access to payment information beyond what you enter.

Turn off scheduled refresh in the popup. Use **Providers** to revoke individual sites. Uninstalling removes the extension and its local storage. Browser history is separate. After a sign-in change, check the source dashboard and refresh before relying on a reading.

For work accounts, check your organization’s browser and data policies. Do not post private account information in issues.
