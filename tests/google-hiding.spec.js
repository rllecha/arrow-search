// What the extension hides or collapses on Google: AI summary, images and ads.
const { test, expect, GOOGLE } = require("./support/test");
const { google, result, results, aiSummary, imageBlock, thumbnail, adBlock } = require("./support/pages");

test.describe("switches", () => {
  test.beforeEach(async ({ site, search }) => {
    site.google((url) =>
      google(result(1, thumbnail("t1")) + imageBlock + result(2), {
        above: aiSummary,
        lang: url.searchParams.get("hl") || "en",
      })
    );
    await search.open();
  });

  test("AI summary and images are hidden at first", async ({ page, search }) => {
    for (const id of ["#ai", "#images", "#t1"]) await expect(page.locator(id)).toBeHidden();
    await expect(page.locator("#r2")).toBeVisible();
    await expect(search.toggle("AI summary")).not.toBeChecked();
    await expect(search.toggle("Images")).not.toBeChecked();
  });

  test("Ctrl+A shows and hides the AI summary only", async ({ page, search }) => {
    await search.press("Control+a");
    await expect(page.locator("#ai")).toBeVisible();
    await expect(page.locator("#images")).toBeHidden();
    await expect(search.toggle("AI summary")).toBeChecked();
    await search.press("Control+a");
    await expect(page.locator("#ai")).toBeHidden();
  });

  test("Ctrl+I shows images and selects the first; again goes back to a result", async ({ page, search }) => {
    await search.press("Control+i");
    await expect(page.locator("#images")).toBeVisible();
    await expect(page.locator("#t1")).toBeVisible();
    await search.expectSelected("#i1");
    await search.press("Control+i");
    await expect(page.locator("#images")).toBeHidden();
    await search.expectSelected("#r1");
  });

  test("Cmd works like Ctrl", async ({ page, search }) => {
    await search.press("Meta+i");
    await expect(page.locator("#images")).toBeVisible();
  });

  test("in the search box, Ctrl+A is the switch and Cmd+A is for the text", async ({ page, search }) => {
    await search.box.focus();
    await search.press("Meta+a");
    await expect(page.locator("#ai")).toBeHidden();
    await search.press("Control+a");
    await expect(page.locator("#ai")).toBeVisible();
    await expect(search.box).toBeFocused();
  });

  test("in the search box, Ctrl+I shows images without leaving it", async ({ page, search }) => {
    await search.box.focus();
    await search.press("Control+i");
    await expect(page.locator("#images")).toBeVisible();
    await expect(search.box).toBeFocused();
    await search.expectSelected("#r1");
  });

  test("the switches work from the keyboard", async ({ page, search }) => {
    await search.toggle("AI summary").focus();
    await search.press("Space");
    await expect(page.locator("#ai")).toBeVisible();
    await expect(search.toggle("AI summary")).toBeFocused();
    await search.press("Enter");
    await expect(page.locator("#ai")).toBeHidden();
    expect(page.url()).toBe(GOOGLE);
  });

  test("clicking a switch works and gives the arrows back", async ({ page, search }) => {
    await search.toggle("AI summary").click();
    await expect(page.locator("#ai")).toBeVisible();
    await search.press("ArrowDown");
    await search.expectSelected("#r2");
  });

  test("the choice is kept, on every Google domain and in open tabs", async ({ context, page, search }) => {
    const other = await context.newPage();
    await other.goto("https://www.google.es/search?q=cats");
    await expect(other.locator("#ai")).toBeHidden();
    await page.bringToFront();
    await search.press("Control+a");
    await expect(other.locator("#ai")).toBeVisible();
    await other.reload();
    await expect(other.locator("#ai")).toBeVisible();
    await expect(other.locator("#images")).toBeHidden();
  });

  test("labels follow Google's language", async ({ search }) => {
    await search.open(`${GOOGLE}&hl=es`);
    await expect(search.toggle("Resumen de IA")).toBeVisible();
    await search.open(`${GOOGLE}&hl=pt-BR`);
    await expect(search.toggle("Resumo de IA")).toBeVisible();
    await search.open(`${GOOGLE}&hl=ja`);
    await expect(search.toggle("AI summary")).toBeVisible();
  });

  test("come back if Google redraws its header", async ({ page, search }) => {
    await page.locator("#arrow-search-toggles").evaluate((el) => el.remove());
    await expect(search.toggle("Images")).toBeVisible();
  });

  test("only exist on the All tab, and nothing is hidden elsewhere", async ({ page, search, worker }) => {
    await page.goto(`${GOOGLE}&udm=14`);
    await expect(search.ring).toBeVisible();
    await expect(page.locator("#arrow-search-toggles")).toHaveCount(0);
    await expect(page.locator("#ai")).toBeVisible();
    await search.press("Control+a"); // the browser's own "select all"
    expect(await worker.evaluate(() => chrome.storage.local.get())).toEqual({});
  });
});

test("hiding the selected picture goes to the result it is beside", async ({ site, search }) => {
  site.google(google(result(1) + result(2, thumbnail("t1")) + result(3)));
  await search.open();
  await search.press("Control+i");
  await search.expectSelected("#t1");
  await search.press("Control+i");
  await search.expectSelected("#r2");
});

// These names are in users' browsers: changing one would lose their choices.
test("the switches are saved under the same names as always", async ({ site, search, worker }) => {
  const saved = () => worker.evaluate(() => chrome.storage.local.get());
  await worker.evaluate(() => chrome.storage.local.set({ showAiSummary: true, showImages: true, showVideos: false }));
  site.google(google(results(1, 3)));
  await search.open();
  await expect(search.toggle("AI summary")).toBeChecked();
  await expect(search.toggle("Images")).toBeChecked();
  await expect(search.toggle("Videos")).not.toBeChecked();
  await search.press("Control+a", "Control+i", "Control+v");
  await expect.poll(saved).toEqual({ showAiSummary: false, showImages: false, showVideos: true });
});

test("an AI summary among the results is hidden, but not results or questions with one", async ({ page, site, search }) => {
  const ai = '<div data-aioc="1">AI summary</div>';
  const markup = google(
    `<div id="ai">${ai}</div>${result(1, ai)}<div id="questions"><div class="related-question-pair">${ai}</div></div>`
  );
  // The rule for this case expects an element between #rcnt and #center_col.
  site.google(markup.replace('<div id="center_col">', '<div><div id="center_col">'));
  await search.open();
  await expect(page.locator("#ai")).toBeHidden();
  await expect(page.locator("#r1")).toBeVisible();
  await expect(page.locator("#questions")).toBeVisible();
});

test("hidden parts never flash in while the page loads", async ({ page, site, search }) => {
  // Runs while the page is still being read, before the extension's interface exists.
  const look = `<script>
    const style = (id) => getComputedStyle(document.getElementById(id));
    window.early = { ai: style("ai").display, images: style("images").display, ads: style("ads").visibility };
  </script>`;
  site.google(google(adBlock() + imageBlock + look + result(1), { above: aiSummary }));
  await search.open();
  expect(await page.evaluate(() => window.early)).toEqual({ ai: "none", images: "none", ads: "hidden" });
});

test.describe("ads", () => {
  test("are collapsed and never selected", async ({ page, site, search }) => {
    site.google(google(adBlock() + results(1, 2)));
    await search.open();
    await expect(page.locator("#ads-list")).toBeHidden();
    await expect(page.locator("#ads-button")).toBeVisible();
    await search.expectSelected("#r1");
  });

  test("are collapsed even if Google misses the first click", async ({ page, site, search }) => {
    site.google(google(adBlock(1) + results(1, 2)));
    await search.open();
    await expect(page.locator("#ads-list")).toBeHidden();
    await expect(page.locator("#ads-button")).toBeVisible();
  });

  test("stay open when the user opens them again", async ({ page, site, search }) => {
    site.google(google(adBlock() + results(1, 2)));
    await search.open();
    await expect(page.locator("#ads-button")).toBeVisible(); // collapsing has finished
    await page.locator("#ads-button").click();
    await expect(page.locator("#ads-list")).toBeVisible();
    await page.waitForTimeout(1500); // longer than the extension's checks
    await expect(page.locator("#ads-list")).toBeVisible();
  });

  test("are shown as they are if they can't be collapsed", async ({ page, site, search }) => {
    site.google(google(adBlock(1000) + results(1, 2)));
    await search.open();
    await expect(page.locator("#ads-button")).toBeVisible({ timeout: 8000 });
    await expect(page.locator("#ads-list")).toBeVisible();
  });
});
