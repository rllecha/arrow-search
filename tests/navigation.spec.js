const { test, expect, GOOGLE } = require("./support/test");
const { google, result, results } = require("./support/pages");

// Three pages of four results.
const pages = (url) => {
  const start = Number(url.searchParams.get("start"));
  return google(results(start + 1, start + 4), {
    prev: start > 0 ? `/search?q=cats&start=${start - 4}` : "",
    next: start < 8 ? `/search?q=cats&start=${start + 4}` : "",
  });
};

test.describe("moving", () => {
  test.beforeEach(async ({ site, search }) => {
    site.google(pages);
    await search.open();
  });

  test("selects the first result when the page opens", async ({ search }) => {
    await search.expectSelected("#r1");
  });

  test("moves down and up", async ({ search }) => {
    await search.press("ArrowDown", "ArrowDown");
    await search.expectSelected("#r3");
    await search.press("ArrowUp");
    await search.expectSelected("#r2");
  });

  test("stays on the first result of the first page", async ({ page, search }) => {
    await search.press("ArrowUp");
    await search.expectSelected("#r1");
    expect(page.url()).toBe(GOOGLE);
  });

  test("leaves Shift+arrow to the browser, for selecting text", async ({ search }) => {
    await search.press("Shift+ArrowDown");
    await search.expectSelected("#r1");
  });

  test("goes to the next page after the last result", async ({ page, search }) => {
    await search.press("ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown");
    await expect(page).toHaveURL(/start=4/);
    await search.expectSelected("#r5");
  });

  test("stops at the last result while the key is held down", async ({ page, search }) => {
    for (let i = 0; i < 8; i++) await page.keyboard.down("ArrowDown"); // repeats after the first
    await page.keyboard.up("ArrowDown");
    await search.expectSelected("#r4");
    expect(page.url()).toBe(GOOGLE);
  });

  test("goes back to the last result of the previous page", async ({ page, search }) => {
    await search.open(`${GOOGLE}&start=4`);
    await search.press("ArrowUp");
    await expect(page).toHaveURL(/start=0/);
    await search.expectSelected("#r4");
  });

  test("changes page with left and right", async ({ page, search }) => {
    await search.press("ArrowRight");
    await expect(page).toHaveURL(/start=4/);
    await search.expectSelected("#r5");
    await search.press("ArrowLeft");
    await expect(page).toHaveURL(/start=0/);
    await search.expectSelected("#r1");
  });
});

test("scrolls to keep the selection in view", async ({ page, site, search }) => {
  site.google(google(results(1, 20)));
  await search.open();
  for (let i = 0; i < 14; i++) await search.press("ArrowDown");
  await search.expectSelected("#r15");
  await expect(page.locator("#r15")).toBeInViewport({ ratio: 1 });
  for (let i = 0; i < 14; i++) await search.press("ArrowUp");
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("the outline stays below Google's search suggestions", async ({ site, search }) => {
  site.google(google(results(1, 3)));
  await search.open();
  const layer = await search.ring.evaluate((el) => Number(getComputedStyle(el).zIndex));
  expect(layer).toBeLessThan(128); // the suggestions' z-index
});

test("skips results that are not visible", async ({ site, search }) => {
  site.google(google(result(1) + `<div style="display: none">${result(2)}</div>` + result(3)));
  await search.open();
  await search.press("ArrowDown");
  await search.expectSelected("#r3");
});

test.describe("pages that change after loading", () => {
  const addAbove = (page, n) =>
    page.locator("#rso").evaluate((el, markup) => el.insertAdjacentHTML("afterbegin", markup), result(n));

  test.beforeEach(async ({ site, search }) => {
    site.google(google(results(1, 3)));
    await search.open();
  });

  test("stays at the top until the user moves", async ({ page, search }) => {
    await addAbove(page, 9);
    await search.expectSelected("#r9");
  });

  test("keeps the user's selection", async ({ page, search }) => {
    await search.press("ArrowDown");
    await addAbove(page, 9);
    await search.expectSelected("#r2");
  });

  test("reaches results added at the end", async ({ page, search }) => {
    await page.locator("#botstuff").evaluate((el, markup) => (el.innerHTML = markup), result(4));
    await search.press("ArrowDown", "ArrowDown", "ArrowDown");
    await search.expectSelected("#r4");
  });
});

test.describe("opening", () => {
  test.beforeEach(async ({ site, search }) => {
    site.google(google(results(1, 3)));
    await search.open();
  });

  test("Enter opens the first result without moving first", async ({ page, search }) => {
    await search.press("Enter");
    await expect(page).toHaveURL("https://example.com/1");
  });

  test("Enter opens the selected result", async ({ page, search }) => {
    await search.press("ArrowDown", "Enter");
    await expect(page).toHaveURL("https://example.com/2");
  });

  for (const moves of [0, 1]) {
    test(`Cmd/Ctrl+Enter opens a new tab after ${moves} moves`, async ({ context, page, search }) => {
      for (let i = 0; i < moves; i++) await search.press("ArrowDown");
      const opened = context.waitForEvent("page");
      await search.press("ControlOrMeta+Enter");
      await expect(await opened).toHaveURL(`https://example.com/${moves + 1}`);
      expect(page.url()).toBe(GOOGLE);
    });
  }
});

test.describe("search box", () => {
  test.beforeEach(async ({ site, search }) => {
    site.google(google(results(1, 3)));
    await search.open();
  });

  test("/ goes to the search box and selects its text", async ({ page, search }) => {
    await search.press("/");
    await expect(search.box).toBeFocused();
    await page.keyboard.type("dogs");
    await expect(search.box).toHaveValue("dogs");
  });

  test("keys type normally in it", async ({ page, search }) => {
    await search.box.focus();
    await search.press("ArrowDown");
    await page.keyboard.type("i/?r");
    await expect(search.box).toHaveValue(/i\/\?r/);
    await search.expectSelected("#r1");
    expect(page.url()).toBe(GOOGLE);
  });

  test("Esc gives the arrows back to the results", async ({ search }) => {
    await search.press("/", "Escape");
    await expect(search.box).not.toBeFocused();
    await search.press("ArrowDown");
    await search.expectSelected("#r2");
  });
});

test.describe("hint bar", () => {
  test("H hides it, and it stays hidden", async ({ site, search }) => {
    site.google(google(results(1, 3)));
    await search.open();
    await expect(search.bar).toBeVisible();
    await search.press("h");
    await expect(search.bar).toBeHidden();
    await search.open();
    await expect(search.bar).toBeHidden();
    await search.press("h");
    await expect(search.bar).toBeVisible();
  });

  test("H can still be typed in the search box", async ({ site, search }) => {
    site.google(google(results(1, 3)));
    await search.open();
    await search.press("/", "h");
    await expect(search.box).toHaveValue("h");
    await expect(search.bar).toBeVisible();
  });

  test("starts every label with a capital letter", async ({ site, search }) => {
    site.google(google(results(1, 3)));
    await search.open();
    await expect(search.bar).toContainText("Move");
    for (const label of ["Open", "New tab", "Search", "Toggle AI", "Toggle images", "Toggle videos", "Images tab", "Copy", "Hide"]) {
      await expect(search.bar).toContainText(label);
    }
  });

  for (const [theme, background] of [["light", "#fff"], ["dark", "#1f1f1f"]]) {
    test(`follows the page's ${theme} theme`, async ({ site, search }) => {
      site.google(google(results(1, 3), { style: `body { background: ${background}; }` }));
      await search.open();
      await expect(search.bar).toHaveCSS("background-color", theme === "dark" ? "rgb(54, 56, 64)" : "rgb(255, 255, 255)");
    });
  }
});
