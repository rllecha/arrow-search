# AGENTS.md

Guidance for AI coding agents (and humans) working on Arrow Search: a Manifest V3 browser extension in plain JavaScript. The extension has no dependencies and no bundler; npm is only used for the tests.

## Working quickly

- **Go straight to the files you need.** Use the Layout table to pick them, and read only the relevant parts. Don't survey the whole repository for a small change.
- **Never run the browser tests locally**, not even a single spec: no `make e2e`, `npm test` or `npx playwright test`. Write them, and let the pull request run them.
- **Every new feature must come with its browser tests**, in the same pull request. See [Browser tests](#browser-tests).
- **Never wait for GitHub Actions to finish.** No `gh pr checks --watch`, `gh run watch`, sleeping or polling. Push, open the pull request, report that its checks are still running, and stop. Never say they passed without having seen it. If the user reports a failure, read its log (`gh run view <id> --log-failed`), fix it and push, again without waiting.
- **Don't install or hunt for missing tools.** If Node.js isn't there, leave `make check` to the pull request.
- **Branch first**, before editing. If the name is taken, choose another: the branch may belong to another session's worktree, so leave it alone.
- **Adding a file that ships** means editing `manifest.json`, the `Makefile` and the Layout table. For an icon, edit `icon.svg` and run `make icons`.

## Build and check

```sh
make          # packages build/arrow-search.zip
make check    # checks the syntax of the scripts and manifest
make test     # tests the commit-message rules and release versioning
make e2e      # tests the extension in Chrome, with Playwright (not for agents)
make icons    # renders icon.svg into the PNG icons (needs ffmpeg and Chromium)
make hooks    # turns on the commit-message check (also done by make)
make clean    # removes build output
```

- `make check` and `make e2e` need Node.js. Pull requests run `make check` and the browser tests.
- To try a change: load the repository folder at `chrome://extensions` (Developer mode → Load unpacked). After each edit, reload the extension there, then reload the search page.
- The browser tests use imitations of Google, so they can't notice when the real sites change. Check changes on the real pages too, and say so when reporting if you couldn't.

## Layout

| Path | What it holds |
|---|---|
| `manifest.json` | Supported sites, permissions, entry points |
| `content.js` | Everything on the Google search page: finding results, selection, keys, hint bar, Google switches, ad collapsing |
| `background.js` | Service worker that downloads an image when the user copies it |
| `README.md`, `PRIVACY.md`, `LICENSE`, `CONTRIBUTING.md` | User documentation, the privacy policy, the MIT licence and the guide for outside contributors |
| `docs/screenshots/` | The images for the README and the Chrome Web Store listing: screenshots at the store's 1280×800, the 440×280 promo tile drawn by `tools/render-promo.swift`, and Google's official store badge, which may be resized but not modified (not shipped) |
| `icon.svg`, `icon-*.png` | The icon's source, and the sizes rendered from it that ship. Run `make icons` when the source changes |
| `tests/*.spec.js` | Playwright tests, by area |
| `tests/support/` | `test.js` (Chrome with the extension, fake network, helpers), `pages.js` (imitation search pages), `png.js` (makes test images), `package-extension.js` (runs `make zip` before the tests) |
| `playwright.config.js`, `package.json` | Playwright's settings, and the only npm dependency |
| `Makefile` | Packaging and checks; lists the files that ship |
| `tools/*.sh`, `tools/render-promo.swift`, `.githooks/` | Commit-message checks, release versioning (tested by `tools/test-release.sh`), icon and promo tile rendering |
| `.github/workflows/` | `release.yml` (continuous delivery), `checks.yml` (pull request checks), `browser-tests.yml` (Playwright, must pass before merging) |
| `.github/ISSUE_TEMPLATE/` | The issue forms (bug report, feature idea) and the chooser's links. Keep them in step with `CONTRIBUTING.md` |

Keep the extension's files in the root: the folder is loaded directly as an unpacked extension. A new file that ships must also be added to the `Makefile`.

## Gotchas

- **Selectors:** Google's class names change all the time. Use ids, `data-*` attributes, roles and measured sizes instead, as `SITE` and `cardFor` do.
- **Refreshes:** `refresh()` rebuilds `results` whenever the page changes. An item's `key` element is what identifies it between refreshes, so it must be one the site doesn't replace.
- **Order of handlers:** the script runs at `document_start` so its key handler comes before the site's, and so hidden parts never flash in.
- **Real focus:** selecting an item focuses its link, so `Enter` and its modifiers behave natively. Maps, images and videos go through the `proxy` link.
- **Hidden map:** Google hides `#lu_map` with `visibility` but it keeps its size, so `isVisible` is the wrong test for it.
- **Control and Command:** both are accepted for shortcuts, because remappers such as Karabiner can swap them before the browser sees the key.
- **Clipboard:** `navigator.clipboard.write` must be called straight from the key press, with a promise for the image. Awaiting the image first loses the permission.
- **Ads:** they are collapsed by clicking Google's own button. A second click undoes the first, hence the timer and the double check in `collapseAds`.
- **Image downloads:** `background.js` can reach any HTTPS site. Keep its limits: only on the copy shortcut, public HTTPS addresses only, no cookies, no referrer.
- **Permissions:** the Chrome Web Store reviews every permission and host. Don't add one without a strong reason, and when one changes, update what `PRIVACY.md` says, and the permission justifications in the Chrome Web Store dashboard.
- **Saved settings:** `showAiSummary`, `showImages` and `showVideos` (`chrome.storage.local`) and `arrow-search-hide-hints` (`localStorage`) are live user data. Keep them backward compatible.
- **Adding a Google domain:** add it to `matches` in `manifest.json`, and to the table under "Supported sites" in `README.md`. The store description doesn't list the domains (the store counts lists of places as keyword spam), so it needs no change. Only Google is supported: all of `SITE` is Google's markup.

## Browser tests

- **A feature without tests is not finished.** Don't open its pull request until they are written. Cover the normal use, each new shortcut or setting, and where it must do nothing (the search box, other tabs, other Google pages such as Maps).
- Any other change in behaviour needs a test too. Fixes get one that fails without the fix.
- Put tests in the spec for their area, or in a new `tests/<area>.spec.js` if none fits. Add any new markup they need to `tests/support/pages.js`.
- The tests package the extension with `make zip` and load that, so they check what is released. `EXTENSION_DIR=<folder> npm test` tests another copy.
- Agents write these tests but never run them locally; the pull request does. People can run only the ones they need, with `npx playwright test navigation` or `-g "ads"`; add `--headed` to watch.
- Nothing reaches the network: `site.google(...)` and `site.serve(...)` answer requests, and any address ending in `-200x120.png` is an image of that size.
- `tests/support/pages.js` copies only the markup `content.js` relies on. When a selector changes because a site did, update both.
- `search.expectSelected("#r2")` compares the outline with the element's position, so elements need a real size and some space around them.
- They run in Chrome for Testing, because regular Chrome no longer lets a script load an extension.

## Branches and pull requests

After the initial commit, never commit or push directly to `main`: every push to `main` can publish a release.

1. Branch from an up-to-date `main`. Name the branch after the change: `feat/news-tab-shortcut`, `fix/map-selection`, `ci/pr-checks`.
2. Write the tests for the change (see [Browser tests](#browser-tests)), commit in Conventional Commits format (below), and push the branch.
3. Open a pull request with `gh pr create`. Its title must also be a Conventional Commit, because a squash merge uses it as the commit message on `main`.
4. `.github/workflows/checks.yml` checks the commit messages and title, runs `make test` and `make check`, and packages the extension. `browser-tests.yml` runs the browser tests. **All of these must pass before merging, the browser tests included.** Never skip, weaken or delete a test just to make it pass. Don't wait for the results.
5. The repository owner merges. Agents don't merge unless asked to.

When one change depends on another unmerged pull request, branch from that branch and open the pull request against it (`gh pr create --base <branch>`). Say in the description which pull request must be merged first.

## Commit messages

Every commit must follow [Conventional Commits](https://www.conventionalcommits.org), because releases are made from them:

```
<type>(<optional scope>): <description>
```

| Type | Release |
|---|---|
| `feat` | New minor version (1.7.0 → 1.8.0) |
| `fix`, `perf` | New patch version (1.7.0 → 1.7.1) |
| `feat!`, `fix!`… or a `BREAKING CHANGE:` footer | New major version (1.7.0 → 2.0.0) |
| `refactor`, `docs`, `style`, `test`, `build`, `ci`, `chore`, `revert` | No release |

- Choose the type for what the change means to users. `feat` and `fix` publish a release, so use them only for real changes to the extension. Tooling, CI and docs changes never use them.
- The description becomes a line in the release notes. Write it lowercase and in the imperative ("add news stories").
- Running `make` (or `make hooks`) once turns on `.githooks/commit-msg`, which rejects any other format. Never bypass it with `--no-verify`.
- The format rules live in one place, `tools/commit-format.sh`, which both the hook and CI use.

## Releasing

Releases are automatic. Never create tags or releases by hand. While there is no `v*` tag, the next push to `main` publishes the first release, `v1.0.0`, whatever its commits. On every push to `main`, `.github/workflows/release.yml`:

1. checks every new commit's message (`tools/check-commits.sh`),
2. works out the next version from the commits since the last `v*` tag (`tools/next-release.sh`),
3. if a release is due, checks the syntax, packages the extension, tags the commit `vX.Y.Z` and publishes release `vX.Y.Z`, with `arrow-search.zip` attached and notes listed from the commit messages.

The browser tests also run on every push to `main`, but a release doesn't wait for them, so they must pass on the pull request first.

The git tag is the real version. `make` writes it into the packaged manifest, which is what the Chrome Web Store and the releases get. `manifest.json` in the repository stays at `0.0.0`, so a folder loaded unpacked shows that it's a development copy. Don't set a version in it by hand.

`main` is protected by a ruleset: changes reach it only through a squash-merged pull request whose checks and browser tests pass. Force-pushing to it and deleting it are blocked too.

To preview what the next release would be: `tools/next-release.sh notes.md`.
