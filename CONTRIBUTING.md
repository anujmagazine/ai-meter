# Contributing

Load the `extension` directory directly in Chrome using the [setup instructions](README.md#install-in-chrome). Reload the extension after editing the worker or manifest. There is no build step or package installation.

- `readers/` holds one file per provider: its dashboard URL, the labels to look for and any special reader.
- `core.js` has the shared page reader, failure diagnosis, reset parsing and pacing. Functions injected through scripting must be self-contained.
- `problems.js` holds the wording for each failure and builds the copied report. Never add page text, account details or usage figures to it.
- `metrics.js` handles history, cycle summaries and billing calculations. `insights.*` renders the dashboard.
- `worker.js` owns tab lifetime, alarms, caching and the toolbar badge.
- `providers.*` manages site permissions. `popup.*` and `style.css` render the toolbar view.

Use Node.js 22 or newer and run `node --test tests/*.cjs`. The tests simulate dashboards and Chrome APIs. They do not sign in or verify live provider behavior.

## Fix or add a provider

**To fix a reader,** add a sample to that provider’s file in `tests/fixtures/`. Each block is the text around one meter, with made-up numbers, and `left` is the percentage AI Meter should show. Run the tests to see it fail, then update the labels in `extension/readers/`. Copilot has its own reader, tested in `tests/five.cjs` and `tests/dates.cjs`.

**To add a provider:**

1. Copy a file in `extension/readers/` and give it the next unused number. Numbers are storage keys, so never reuse or reorder them.
2. Add its site to `optional_host_permissions` in the manifest, in number order.
3. Load the file in `popup.html`, `providers.html`, `insights.html` and `worker.js`. A test checks these steps.
4. Add a fixture and list it in `tests/readers.cjs`. Ideas for the provider in `ideas.json` are optional.

## Before a pull request

1. Use fabricated data to reproduce dashboard changes. Add a regression case for the failure. Never commit exported pages, tokens, account details or personal screenshots.
2. Check a fresh install with no selected providers. Confirm that no tabs open on refresh. Enable just one site and check its reading against the dashboard.
3. Verify a scheduled check, a failed read, revocation and a tab selected during collection. The selected tab should stay open.
4. Document any new host permission, stored field or limitation. Include your Chrome version and which checks you ran.

Keep pull requests focused. Contributions are accepted under the project’s MIT license.
