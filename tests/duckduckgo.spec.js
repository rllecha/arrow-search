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

  test("the search box and hint bar shortcuts work", async ({ search }) => {
    await search.press("h");
    await expect(search.bar).toBeHidden();
    await search.press("/");
    await expect(search.box).toBeFocused();
    await search.press("Escape", "ArrowDown");
    await search.expectSelected("#r2");
  });

  test("its images page is left alone", async ({ page, search }) => {
    await page.goto("https://duckduckgo.com/?q=cats&iax=images");
    await expect(page.locator("#arrow-search-ui")).toBeAttached();
    await search.press("ArrowDown");
    await expect(search.ring).toBeHidden();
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

test("DuckDuckGo HTML: up on the first result stays on the page", async ({ page, site, search }) => {
  site.serve((url) => url.hostname === "html.duckduckgo.com", (url) => duckDuckGoHtml(Number(url.searchParams.get("s"))));
  await search.open("https://html.duckduckgo.com/html/?q=cats&s=2");
  await search.press("ArrowUp");
  await search.expectSelected("#r3");
  expect(page.url()).toContain("s=2");
});
