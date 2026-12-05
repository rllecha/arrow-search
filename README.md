# Arrow Search

A browser extension for browsing Google and DuckDuckGo results with the arrow keys. On Google it also hides the AI summary, images and videos, and collapses the ads.

## Features

- **Arrow-key browsing:** the selected result is outlined, and `Enter` opens it. Ads are never selected.
- **More than links:** on Google, the arrows also reach maps, places, the side panel's Wikipedia article, news stories, videos, image blocks and the Images tab
- **Page changes:** going past the last result opens the next page; on Google, going up from the first one returns to the end of the previous page
- **AI summary and images hidden by default** on Google's "All" tab, each with a switch beside the search box
- **Videos switch:** hides the "Videos" and "Short videos" blocks, which are shown by default
- **Sponsored results collapsed** with Google's own button, so you can still open them
- **Hint bar:** shows the available shortcuts at the bottom of the page, until you hide it with `H`
- **Image copying:** copies the original from the Images tab when it's available, or else the preview

## Shortcuts

| Key | Action |
|---|---|
| `↑` `↓` | Move between results |
| `←` `→` | Move between images, stories or short videos, reach the map or Wikipedia article in the side panel, or change page |
| `Enter` | Open the selection (`⌘ Enter`, or `Ctrl Enter` outside macOS, for a new tab) |
| `/` | Go to the search box |
| `Esc` | Leave the search box |
| `H` | Show or hide the hint bar |
| `⌃ C` | Copy the selected image (Google) |
| `⌃ A` | Show or hide the AI summary (Google) |
| `⌃ I` | Show or hide images (Google) |
| `⌃ V` | Show or hide videos (Google) |
| `I` / `R` | Open the Images tab / go back to the results (Google) |

`⌃` is the Control key. `⌘` also works in its place, except that `⌘ A` in the search box still selects its text. In the search box, `⌃ V` and `⌘ V` still paste.

## Supported sites

- **Google:** google.com, .es, .cat, .co.uk, .fr, .de, .it and .pt
- **DuckDuckGo:** the normal, no-AI and HTML versions

## Install

It works in Chrome and other Chromium-based browsers.

1. Download `arrow-search.zip` from the [latest release](https://github.com/rllecha/arrow-search/releases/latest) and unzip it, or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.

It doesn't update itself. To update, replace the folder's contents with the new version and reload the extension at `chrome://extensions`.

## Privacy

There is no tracking and no server. The switches, and whether the hint bar is hidden, are saved in the browser.

The extension asks for access to all HTTPS sites because copying an image can mean downloading it from the site that hosts it. That only happens when you press the copy shortcut, and the request carries no cookies or referrer.

## Contributing

Commits must follow [Conventional Commits](https://www.conventionalcommits.org) (e.g. `feat: support Bing results`), because releases are made from them automatically. See [AGENTS.md](AGENTS.md) for the project layout, commit rules and release process.
