# Chrome Web Store listing

What to enter in the [developer dashboard](https://chrome.google.com/webstore/devconsole) when publishing. Keep it in step with the extension: update this file in the same pull request as a change it describes.

## Package

Upload `arrow-search.zip` from the latest [release](https://github.com/rllecha/arrow-search/releases/latest), or run `make`. The release workflow puts the version in it.

## Store listing

**Name:** Arrow Search

**Summary** (from the manifest, 132 characters at most): Browse Google results with the arrow keys, hide the AI summary, images and videos, and collapse sponsored results.

**Category:** Productivity

**Language:** English

**Description:**

> Search Google without reaching for the mouse.
>
> Arrow Search outlines the first result as soon as the page opens. Move with ↑ and ↓, and press Enter to open the result, or ⌘ Enter (Ctrl Enter on Windows and Linux) to open it in a new tab. Going past the last result opens the next page.
>
> The arrows reach more than links: maps, places, the side panel's Wikipedia article, news stories, videos, image blocks and the Images tab. Use ← and → to move along a row of images or stories.
>
> A calmer results page:
> • The AI summary and image blocks are hidden by default, each with a switch beside the search box (⌃ A and ⌃ I)
> • Videos can be hidden too (⌃ V)
> • Sponsored results are collapsed with Google's own button, so you can still open them
>
> More shortcuts:
> • / goes to the search box, Esc leaves it
> • I opens the Images tab, R goes back to the results
> • ⌃ C copies the selected image: on the Images tab, the original when it's available
> • H shows or hides the hint bar at the bottom of the page
>
> Works on google.com, .es, .cat, .co.uk, .fr, .de, .it and .pt.
>
> Private by design: no tracking, no analytics, no account and no server. Your settings stay in your browser.

**Images** (still to make):

- Icon: `icon-128.png`
- Screenshots: 1 to 5, 1280×800 or 640×400. Suggested: a results page with a result outlined and the hint bar; the AI summary switches beside the search box; an image selected in an image block.
- Small promo tile: 440×280 (required)

## Privacy practices

**Single purpose:** Keyboard navigation of Google search results, with options to hide parts of the results page.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Saves whether the AI summary, images and videos are shown, so the choice applies to every search. |
| `clipboardWrite` | Puts the selected image on the clipboard when the user presses the copy shortcut. |
| Host permission `https://*/*` | When the user presses the copy shortcut on an image, the extension downloads the original image from the site that hosts it, which can be any site. Nothing is requested otherwise, and the request carries no cookies or referrer. |
| Content script on Google search | Finds the results, draws the outline and handles the arrow keys. |

**Remote code:** No. All the code is in the package.

**Data usage:** Collects none of the listed kinds of data. Tick the three certifications (no selling, no unrelated use, no creditworthiness use).

**Privacy policy URL:** the public address of [PRIVACY.md](PRIVACY.md). The repository is private for now, so this address must be public before publishing (for example a GitHub Pages copy, or the file once the repository is public).
