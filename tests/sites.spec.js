const { test, expect } = require("./support/test");
const { google, results, duckDuckGo, duckDuckGoHtml } = require("./support/pages");
const { content_scripts: [{ matches }] } = require("../manifest.json");

// Every site in the manifest, so a new one is tested as soon as it's added.
for (const pattern of matches) {
  const address = pattern.replace(/\*$/, "?q=cats");
  test(`runs on ${new URL(address).host}`, async ({ site, search }) => {
    site.google(google(results(1, 3)));
    site.serve((url) => url.hostname.endsWith("duckduckgo.com"), duckDuckGo());
    site.serve((url) => url.hostname === "html.duckduckgo.com", duckDuckGoHtml(0));
    await search.open(address);
    await search.press("ArrowDown");
    await search.expectSelected("#r2");
  });
}

for (const address of ["https://example.com/", "https://www.google.com/maps", "https://mail.google.com/search?q=cats"]) {
  test(`does not run on ${address}`, async ({ page, site }) => {
    site.serve(() => true, google(results(1, 3)));
    await page.goto(address);
    await page.waitForTimeout(300);
    await expect(page.locator("#arrow-search-ui")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-arrow-search-hide");
  });
}
