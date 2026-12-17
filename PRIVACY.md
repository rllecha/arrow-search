# Privacy policy

Arrow Search doesn't collect, store or share any personal data. It has no analytics, no tracking and no server of its own.

## What it reads

It runs only on Google search pages, and reads them to find the results, maps, images, videos and news the arrow keys move between. That stays in the page: nothing is recorded or sent anywhere.

## What it saves

Four settings are kept in your browser, and never leave it:

- whether the AI summary, images and videos are shown (`chrome.storage.local`)
- whether the hint bar is hidden (the page's `localStorage`)

Removing the extension deletes the first three. The fourth can be cleared with Google's site data.

## Network requests

The extension makes a request of its own only when you press the copy shortcut (`⌃ C`) on an image. It then downloads that image, from the site that hosts it or from Google's preview, to put it on your clipboard. That is why it asks for access to all HTTPS sites: the image can be on any of them.

These requests:

- are made only for the image you chose to copy, and only to public HTTPS addresses
- carry no cookies and no referrer, so the site can't tell who you are or what you searched for
- are limited to 40 MB, and give up after 12 seconds

The image goes to your clipboard and nowhere else.

## Changes

Any change to this policy will be published in this file, in the extension's [repository](https://github.com/rllecha/arrow-search).
