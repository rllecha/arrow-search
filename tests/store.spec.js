const { test, expect } = require("./support/test");

// The Chrome Web Store's limits, checked on the packaged manifest.
test("the manifest fits the Chrome Web Store", async ({ worker }) => {
  const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
  expect(manifest.name.length).toBeLessThanOrEqual(75);
  expect(manifest.description.length).toBeLessThanOrEqual(132);
  expect(manifest.version).toMatch(/^\d+(\.\d+){0,3}$/);
  expect(manifest.icons["128"]).toBeTruthy();
});

test("runs on Google only", async ({ worker }) => {
  const matches = await worker.evaluate(() => chrome.runtime.getManifest().content_scripts.flatMap((s) => s.matches));
  for (const pattern of matches) expect(pattern).toMatch(/^https:\/\/www\.google\.[a-z.]+\/search\*$/);
});

// The README's "Supported sites" table lists the same sites.
test("runs on the supported Google sites", async ({ worker }) => {
  const matches = await worker.evaluate(() => chrome.runtime.getManifest().content_scripts.flatMap((s) => s.matches));
  const sites = matches.map((pattern) => new URL(pattern.replace("*", "")).hostname.replace("www.", ""));
  expect(sites.sort()).toEqual(["google.co.uk", "google.com", "google.de", "google.es", "google.fr", "google.it", "google.pt"]);
});

// Every permission shows a warning or needs a justification in the store, so the list is fixed.
// clipboardWrite is needed: without it, the copy shortcut fails in real Chrome, though the
// tests can't tell, since they grant the clipboard permission to the page themselves.
test("asks only for the permissions it needs", async ({ worker }) => {
  const manifest = await worker.evaluate(() => chrome.runtime.getManifest());
  expect(manifest.permissions).toEqual(["storage", "clipboardWrite"]);
  expect(manifest.host_permissions).toEqual(["https://*/*"]);
});
