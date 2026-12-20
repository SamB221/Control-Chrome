# Control for Reddit

Use the Chrome extension to hide main feeds, subreddit feeds, left navigation,
or notification shortcuts. Grayscale is available separately.

## Keep selected subreddit feeds visible

Enable **Hide subreddit feeds** and open **Manage subreddit allowlist** in
the popup. Enter names such as `r/science, books` and select **Save allowlist**.
Names are case-insensitive. To clear all exceptions, save an empty list.
For a combined feed like `r/science+books`, both names must be allowed.
The list syncs with your other settings and does not override **Hide main feeds**.

## Regression tests

From the project root, run `node --test tests/routes.test.js` for URL matching,
storage changes, and fallback navigation. Run `sh tests/browser.sh` for the local
Chrome fixtures. Set CHROME to the Chrome executable if it is outside the default
macOS location. These tests use a temporary browser profile and simulated sync
storage. They do not access Reddit.

Before publishing, load the unpacked extension and check both Reddit layouts.
With only Hide main feeds enabled, navigate from a subreddit to Home and back.
Confirm the homepage stays empty and posts, comments, search and profiles remain
accessible. Toggle each setting in the popup with the options page open and
check that the page and the controls update without a reload.
