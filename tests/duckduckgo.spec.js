const { test, expect } = require("./support/test");
const { duckDuckGo, duckDuckGoHtml } = require("./support/pages");

test.describe("DuckDuckGo", () => {
  test.beforeEach(async ({ site, search }) => {
    site.serve((url) => url.hostname === "duckduckgo.com", duckDuckGo());
    await search.open("https://duckduckgo.com/?q=cats");
  });

  test("moves through results, not ads, and opens them", async ({ page, search }) => {
    await search.expectSelected("#r1");
    await search.press("ArrowDown");
    await search.expectSelected("#r2");
    await search.press("Enter");
    await expect(page).toHaveURL("https://example.com/2");
  });

  test("down on the last result loads more and moves on", async ({ search }) => {
    await search.press("ArrowDown", "ArrowDown", "ArrowDown");
    await search.expectSelected("#r4");
  });

  test("right loads more and keeps the selection", async ({ page, search }) => {
    await search.press("ArrowDown", "ArrowRight");
    await expect(page.locator("#r4")).toBeVisible();
    await search.expectSelected("#r2");
  });

  test("has none of the Google extras", async ({ page, search }) => {
    await search.press("i", "Control+i");
    await expect(page).toHaveURL("https://duckduckgo.com/?q=cats");
    await expect(page.locator("#arrow-search-toggles")).toHaveCount(0);
  });
});

test("DuckDuckGo HTML: skips ads and changes page", async ({ page, site, search }) => {
  site.serve((url) => url.hostname === "html.duckduckgo.com", (url) => duckDuckGoHtml(Number(url.searchParams.get("s"))));
  await search.open("https://html.duckduckgo.com/html/?q=cats");
  await search.expectSelected("#r1");
  await search.press("ArrowDown", "ArrowDown");
  await expect(page).toHaveURL(/s=2/);
  await search.expectSelected("#r3");
  await search.press("ArrowLeft");
  await expect(page).toHaveURL(/s=0/);
  await search.expectSelected("#r1");
});
