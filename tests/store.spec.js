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
