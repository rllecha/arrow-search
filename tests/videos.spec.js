// Google's "Videos" and "Short videos" blocks, and the switch that hides them.
const { test, expect } = require("./support/test");
const { google, result, videoBlock, shortVideoBlock } = require("./support/pages");

const resultWithVideo = result(3, `<div data-surl="https://example.com/3"><div data-vll="1">Video</div></div>`);

test.beforeEach(async ({ site, search }) => {
  site.google(google(result(1) + videoBlock + result(2) + shortVideoBlock + resultWithVideo));
  await search.open();
});

test("are shown at first, and Ctrl+V hides only the video blocks", async ({ page, search }) => {
  await expect(search.toggle("Videos")).toBeChecked();
  await expect(page.locator("#videos")).toBeVisible();
  await search.press("Control+v");
  await expect(search.toggle("Videos")).not.toBeChecked();
  for (const id of ["#videos", "#shorts"]) await expect(page.locator(id)).toBeHidden();
  for (const id of ["#r1", "#r2", "#r3"]) await expect(page.locator(id)).toBeVisible();
});

test("showing them selects the first; the choice is kept", async ({ page, search }) => {
  await search.press("Meta+v");
  await expect(page.locator("#videos")).toBeHidden();
  await search.open();
  await expect(page.locator("#videos")).toBeHidden();
  await search.press("Control+v");
  await expect(page.locator("#videos")).toBeVisible();
  await search.expectSelected("#v1");
});

test("hiding the selected video goes to the result before it", async ({ search }) => {
  await search.press("ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown");
  await search.expectSelected("#s1");
  await search.press("Control+v");
  await search.expectSelected("#r2");
});

test("the shortcut still pastes in the search box", async ({ context, page, search }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "https://www.google.com" });
  await page.evaluate(() => navigator.clipboard.writeText("dogs"));
  await search.press("/", "ControlOrMeta+v");
  await expect(search.box).toHaveValue("dogs");
  await expect(page.locator("#videos")).toBeVisible();
});

test("down goes through the list, and Enter opens the video", async ({ page, search }) => {
  await search.press("ArrowDown");
  await search.expectSelected("#v1");
  await expect(search.chip).toHaveText("YouTube ↵");
  await search.press("ArrowDown");
  await search.expectSelected("#v2");
  await search.press("Enter");
  await expect(page).toHaveURL("https://www.youtube.com/watch?v=2");
});

test("left and right go along the short videos, scrolling the strip", async ({ page, search }) => {
  await search.press("ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowRight");
  await search.expectSelected("#s2");
  await expect(search.chip).toHaveText("TikTok ↵");
  await search.press("ArrowRight", "ArrowRight", "ArrowRight", "ArrowRight");
  await search.expectSelected("#s6");
  await expect(page.locator("#s6")).toBeInViewport({ ratio: 1 });
  await search.press("ArrowDown");
  await search.expectSelected("#r3");
  await search.press("ArrowUp");
  await search.expectSelected("#s1");
  await expect.poll(() => page.locator("#strip").evaluate((el) => el.scrollLeft)).toBe(0);
});

test("the outline follows its video when the strip is scrolled", async ({ page, search }) => {
  await search.press("ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowRight");
  await search.expectSelected("#s2");
  await page.locator("#strip").evaluate((el) => { el.scrollLeft = 100; });
  await search.expectSelected("#s2");
});

test("right changes page from a video alone in its row", async ({ page, site, search }) => {
  site.google(google(result(1) + videoBlock, { next: "/search?q=cats&start=10" }));
  await search.open();
  await search.press("ArrowDown");
  await search.expectSelected("#v1");
  await search.press("ArrowRight");
  await expect(page).toHaveURL(/start=10/);
});

test("videos from other sites show the site's address", async ({ site, search }) => {
  site.google(google(result(1) + videoBlock.replaceAll("www.youtube.com", "www.example.com")));
  await search.open();
  await search.press("ArrowDown");
  await expect(search.chip).toHaveText("example.com ↵");
});
