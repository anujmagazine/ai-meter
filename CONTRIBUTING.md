# Contributing

Load the `extension` directory directly in Chrome using the [setup instructions](README.md#install-in-chrome). Reload the extension after editing the worker or manifest. There is no build step or package installation.

- `core.js` defines dashboard URLs, isolated readers, reset parsing and pacing. Functions injected through scripting must be self-contained.
- `metrics.js` handles history, cycle summaries and billing calculations. `insights.*` renders the dashboard.
- `worker.js` owns tab lifetime, alarms, caching and the toolbar badge.
- `providers.*` manages site permissions. `popup.*` and `style.css` render the toolbar view.

Use Node.js 22 or newer and run `node --test tests/colors.cjs tests/five.cjs tests/metrics.cjs tests/rates.cjs`. The tests simulate dashboards and Chrome APIs. They do not sign in or verify live provider behavior.

## Before a pull request

1. Use fabricated data to reproduce dashboard changes. Add a regression case for the failure. Never commit exported pages, tokens, account details or personal screenshots.
2. Check a fresh install with no selected providers. Confirm that no tabs open on refresh. Enable just one site and check its reading against the dashboard.
3. Verify a scheduled check, a failed read, revocation and a tab selected during collection. The selected tab should stay open.
4. Document any new host permission, stored field or limitation. Include your Chrome version and which checks you ran.

Keep pull requests focused. Contributions are accepted under the project’s MIT license.
