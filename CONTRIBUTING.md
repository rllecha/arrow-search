# Contributing to Arrow Search

Thanks for helping. Arrow Search is a small extension kept by one maintainer, so these notes are about making a contribution easy to review and merge.

## Reporting a problem

Open a [bug report](https://github.com/rllecha/arrow-search/issues/new?template=bug_report.yml). Its form asks for:

- what you did, what you expected and what happened instead
- the Google address you were on, such as `google.es`, and the tab (All, Images, News…)
- your browser and its version, and the version of Arrow Search (shown at `chrome://extensions`)
- a screenshot, if the page looks wrong

Google changes its pages often, and some changes reach only some people. If something stops working, the address and a screenshot help most.

## Suggesting a feature

Open a [feature idea](https://github.com/rllecha/arrow-search/issues/new?template=feature_request.yml) before writing code, so we can agree it fits. Arrow Search has one purpose: using Google's results pages from the keyboard, and hiding parts of them. Some things are out of scope:

- **Other search engines.** The extension only supports Google.
- **New permissions,** unless there's no other way. Every permission is reviewed by the Chrome Web Store and shown to users when they install.
- **Collecting or sending data.** Nothing leaves the browser, apart from downloading an image the user asks to copy. See the [privacy policy](PRIVACY.md).

## Making a change

There's no build step and there are no dependencies: the extension is plain JavaScript in the repository's root.

1. **Fork the repository** and create a branch named after the change, such as `fix/map-selection` or `feat/news-tab-shortcut`.
2. **Load your copy in Chrome:** open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose the repository folder. After each edit, click the extension's reload button, then reload the search page.
3. **Try the change on the real Google pages,** not only in the tests. The tests use imitations of Google's pages, so they can't tell when Google changes.
4. **Write or update the tests** (see below).
5. **Run `make`** once. It turns on a check that rejects commit messages in the wrong format.
6. **Open a pull request** against `main`.

[AGENTS.md](AGENTS.md) describes the code in more detail: which file does what, and the pitfalls of Google's markup.

## Tests

Every new feature needs browser tests, and every fix needs a test that fails without it. Tests live in `tests/`, by area, and the imitation Google pages they use are in `tests/support/pages.js`.

You need Node.js to run them:

```sh
make check                          # checks the syntax of the scripts and manifest
make test                           # tests the commit-message rules and release versioning
make e2e                            # installs Playwright and runs every browser test
npx playwright test navigation      # runs one spec
npx playwright test -g "ads" --headed   # runs matching tests, in a visible browser
```

The pull request runs them all again.

## Commit messages and pull request titles

Releases are published automatically from the commit messages, so every commit, and the pull request's title, must follow [Conventional Commits](https://www.conventionalcommits.org):

```
<type>(<optional scope>): <description>
```

- `feat:` adds something users will notice, and publishes a new minor version.
- `fix:` corrects something users will notice, and publishes a new patch version.
- `docs:`, `test:`, `refactor:`, `ci:`, `chore:` and the like change nothing for users, and publish nothing.

Write the description in lowercase and in the imperative, such as `fix: keep the outline on the selected image`. It becomes a line in the release notes.

## What happens to your pull request

- **The checks wait for approval.** For security, the maintainer approves the checks of each outside pull request before they run.
- **Every check must pass:** the commit messages, the release script tests, the build, and the browser tests in Chrome.
- **It's squash-merged** into one commit, whose message is the pull request's title.
- **A `feat:` or `fix:` is released at once,** on GitHub, and then uploaded to the Chrome Web Store, where it's reviewed again before users get it.

## Licence

Arrow Search is released under the [MIT licence](LICENSE). By contributing, you agree that your contribution is released under it too.
