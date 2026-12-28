# Arrow Search

A browser extension for browsing Google results with the arrow keys. It also hides the AI summary, images and videos, and collapses the ads.

<a href="https://chromewebstore.google.com/detail/arrow-search/jkbkigmpieagnkljlolmedggbipgpepn"><img src="docs/screenshots/chrome-web-store-badge.png" alt="Available in the Chrome Web Store" width="206" height="58"></a>

[![A Google results page with the first result outlined, the switches beside the search box and the hint bar at the bottom](docs/screenshots/results.jpg)](docs/screenshots/results.jpg)

[![The Images tab with a picture selected, and the hint bar offering to copy it](docs/screenshots/images-tab.jpg)](docs/screenshots/images-tab.jpg)

## Features

- **Arrow-key browsing:** the selected result is outlined, and `Enter` opens it. Ads are never selected.
- **More than links:** the arrows also reach maps, places, the side panel's Wikipedia article, news stories, videos, image blocks and the Images tab
- **Page changes:** going past the last result opens the next page; going up from the first one returns to the end of the previous page
- **AI summary and images hidden by default** on the "All" tab, each with a switch beside the search box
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
| `⌃ C` | Copy the selected image |
| `⌃ A` | Show or hide the AI summary |
| `⌃ I` | Show or hide images |
| `⌃ V` | Show or hide videos |
| `I` / `R` | Open the Images tab / go back to the results |

`⌃` is the Control key. `⌘` also works in its place, except that `⌘ A` in the search box still selects its text. In the search box, `⌃ V` and `⌘ V` still paste.

## Supported sites

Google Search on these sites:

| Site | For |
|---|---|
| google.com | Worldwide |
| google.co.uk | United Kingdom |
| google.es | Spain |
| google.fr | France |
| google.de | Germany |
| google.it | Italy |
| google.pt | Portugal |

Other Google pages, such as Maps and Gmail, are left alone.

## Install

It works in Chrome 105 or later, and in other Chromium-based browsers.

Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/arrow-search/jkbkigmpieagnkljlolmedggbipgpepn), which keeps it up to date.

### From source

To try an unreleased version, or to work on the extension:

1. Download `arrow-search.zip` from the [latest release](https://github.com/rllecha/arrow-search/releases/latest) and unzip it, or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder that contains `manifest.json`.

A copy loaded this way doesn't update itself. To update it, replace the folder's contents with the new version and reload the extension at `chrome://extensions`.

## Privacy

There is no tracking, no analytics and no server: nothing you search or do leaves the browser. The switches, and whether the hint bar is hidden, are saved in the browser. See the [privacy policy](PRIVACY.md).

The extension asks for access to all HTTPS sites because copying an image can mean downloading it from the site that hosts it. That only happens when you press the copy shortcut, and the request carries no cookies or referrer.

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to report a problem, set up the extension for development, run the tests and write commit messages.

## License

[MIT](LICENSE)

Arrow Search is an independent project, not affiliated with or endorsed by Google. Google is a trademark of Google LLC.
