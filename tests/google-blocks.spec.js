// Google's blocks among the results: images, news, maps and places.
const { test, expect, GOOGLE } = require("./support/test");
const {
  google, result, results, imageBlock, thumbnail, newsBlock, mapBlock, placePanel, placeList, imagesTab, wikipediaPanel,
} = require("./support/pages");

const mapsUrl = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

test.describe("image block", () => {
  test.beforeEach(async ({ site, search }) => {
    site.google(google(result(1) + imageBlock + result(2)));
    await search.open();
    await search.press("Control+i"); // images are hidden at first
    await search.expectSelected("#i1");
  });

  test("moves along and between its rows", async ({ search }) => {
    await search.press("ArrowRight");
    await search.expectSelected("#i2");
    await search.press("ArrowDown");
    await search.expectSelected("#i5");
    await search.press("ArrowLeft");
    await search.expectSelected("#i4");
    await search.press("ArrowUp");
    await search.expectSelected("#i1");
  });

  test("is left from its first and last rows", async ({ search }) => {
    await search.press("ArrowUp");
    await search.expectSelected("#r1");
    await search.press("ArrowDown", "ArrowDown", "ArrowDown");
    await search.expectSelected("#r2");
  });

  test("is entered from below at the start of its last row", async ({ search }) => {
    await search.press("ArrowDown", "ArrowDown", "ArrowUp");
    await search.expectSelected("#i4");
  });

  test("Enter opens the image's page", async ({ page, search }) => {
    await search.press("ArrowRight", "Enter");
    await expect(page).toHaveURL("https://example.com/image/2");
  });

  test("Cmd/Ctrl+Enter opens the image's page in a new tab", async ({ context, page, search }) => {
    const opened = context.waitForEvent("page");
    await search.press("ControlOrMeta+Enter");
    await expect(await opened).toHaveURL("https://example.com/image/1");
    expect(page.url()).toBe(GOOGLE);
  });
});

test("pictures beside a result are reached with right, and skipped by down", async ({ page, site, search }) => {
  site.google(google(result(1, thumbnail("t1") + thumbnail("t2")) + result(2)));
  await search.open();
  await search.press("Control+i");
  await search.expectSelected("#t1");
  await search.press("ArrowRight");
  await search.expectSelected("#t2");
  await search.press("ArrowLeft", "ArrowLeft");
  await search.expectSelected("#r1");
  await search.press("ArrowDown");
  await search.expectSelected("#r2");
  await search.press("ArrowUp", "ArrowRight", "Enter");
  await expect(page).toHaveURL("https://example.com/1");
});

test("news stories are a grid", async ({ page, site, search }) => {
  site.google(google(result(1) + newsBlock + result(2)));
  await search.open();
  await search.press("ArrowDown");
  await search.expectSelected("#n1");
  await search.press("ArrowRight");
  await search.expectSelected("#n2");
  await search.press("ArrowDown");
  await search.expectSelected("#n4");
  await search.press("ArrowDown");
  await search.expectSelected("#r2");
  await search.press("ArrowUp");
  await search.expectSelected("#n3");
  await search.press("Enter");
  await expect(page).toHaveURL("https://example.com/news/3");
});

test("the News tab is a grid too", async ({ site, search }) => {
  site.google(google(newsBlock.replaceAll("g-section-with-header", "div")));
  await search.open(`${GOOGLE}&tbm=nws`);
  await search.expectSelected("#n1");
  await search.press("ArrowRight", "ArrowDown");
  await search.expectSelected("#n4");
});

test.describe("maps", () => {
  test("a map among the results opens its place in Google Maps", async ({ page, site, search }) => {
    site.google(google(mapBlock + results(1, 2)));
    await search.open();
    await search.expectSelected("#lu_map");
    await expect(search.chip).toHaveText("Google Maps ↵");
    await search.press("Enter");
    await expect(page).toHaveURL(mapsUrl("Plaça Major, Vic"));
  });

  for (const [name, link] of [
    ["without directions", ""],
    ["whose directions only have coordinates", '<a href="/maps/dir//@41.9,2.2,15z/data=1">Directions</a>'],
  ]) {
    test(`a map ${name} searches for the same words`, async ({ site, search }) => {
      site.google(google(result(1) + mapBlock.replace(/<a .*<\/a>/, link)));
      await search.open();
      await search.press("ArrowDown");
      await search.expectSelected("#lu_map");
      await expect(search.proxy).toHaveAttribute("href", mapsUrl("cats"));
    });
  }

  test("a map is still found once Google covers it with the interactive one", async ({ site, search }) => {
    site.google(google(mapBlock + results(1, 2), { style: "#lu_map { visibility: hidden; }" }));
    await search.open();
    await expect(search.chip).toHaveText("Google Maps ↵");
  });

  test("the side panel is reached with right, and left goes back", async ({ search, site }) => {
    site.google(google(results(1, 3), { side: placePanel }));
    await search.open();
    await search.expectSelected("#r1");
    await search.press("ArrowDown", "ArrowRight");
    await expect(search.chip).toHaveText("Google Maps ↵");
    await expect(search.proxy).toHaveAttribute("href", mapsUrl("Cafe Central, 12 Main Street"));
    await search.press("ArrowLeft");
    await search.expectSelected("#r2");
  });

  test("the side panel is also above the first result", async ({ search, site }) => {
    site.google(google(results(1, 3), { side: placePanel }));
    await search.open();
    await search.press("ArrowUp");
    await expect(search.chip).toBeVisible();
    await search.press("ArrowDown");
    await search.expectSelected("#r1");
  });

  test("a list of places: its map, then each place by name and address", async ({ site, search }) => {
    site.google(google(result(1) + placeList + result(2)));
    await search.open();
    await search.press("ArrowDown");
    await search.expectSelected("#places-map");
    await expect(search.proxy).toHaveAttribute("href", mapsUrl("cats"));
    await search.press("ArrowDown");
    await search.expectSelected("#place1");
    await expect(search.proxy).toHaveAttribute("href", mapsUrl("Cafe One, 7 High Street"));
    await search.press("ArrowDown");
    await search.expectSelected("#place2");
    await expect(search.proxy).toHaveAttribute("href", mapsUrl("Cafe Two"));
    await search.press("ArrowDown");
    await search.expectSelected("#r2");
  });
});

test("folding blocks without a map are not places", async ({ site, search }) => {
  const questions = '<div data-ullb="1"><div role="button" style="width: 600px; height: 100px">Why do cats purr?</div></div>';
  site.google(google(result(1) + questions + result(2)));
  await search.open();
  await search.press("ArrowDown");
  await search.expectSelected("#r2");
});

test("a side panel with a map and an article: down goes from one to the other", async ({ site, search }) => {
  site.google(google(results(1, 3), { side: placePanel + wikipediaPanel }));
  await search.open();
  await search.press("ArrowDown", "ArrowRight");
  await expect(search.chip).toHaveText("Google Maps ↵");
  await search.press("ArrowDown");
  await search.expectSelected("#wiki");
  await search.press("ArrowLeft");
  await search.expectSelected("#r2");
});

test("the side panel's Wikipedia article is reached with right, and left goes back", async ({ page, site, search }) => {
  site.google(google(results(1, 3), { side: wikipediaPanel }));
  await search.open();
  await search.expectSelected("#r1");
  await search.press("ArrowDown", "ArrowRight");
  await search.expectSelected("#wiki");
  await search.press("ArrowLeft");
  await search.expectSelected("#r2");
  await search.press("ArrowRight", "Enter");
  await expect(page).toHaveURL("https://en.wikipedia.org/wiki/Cat");
});

test.describe("Images tab", () => {
  test.beforeEach(async ({ site }) => {
    site.google((url) => (url.searchParams.get("udm") === "2" ? imagesTab() : google(results(1, 3))));
  });

  test("I opens it and R goes back to the results", async ({ page, search }) => {
    await search.open();
    await search.press("r"); // does nothing here
    await search.press("i");
    await expect(page).toHaveURL("https://www.google.com/search?q=cats&udm=2");
    await search.expectSelected("#c1p1");
    await search.press("i"); // does nothing here
    await search.press("r");
    await expect(page).toHaveURL("https://www.google.com/search?q=cats");
    await search.expectSelected("#r1");
  });

  test("I keeps the search's language and country, but not its page", async ({ page, search }) => {
    await search.open(`${GOOGLE}&hl=es&gl=ES&start=10`);
    await search.press("i");
    await expect(page).toHaveURL(`${GOOGLE}&hl=es&gl=ES&udm=2`);
  });

  test("is also recognised by its old address", async ({ site, search }) => {
    site.google(imagesTab());
    await search.open(`${GOOGLE}&tbm=isch`);
    await search.expectSelected("#c1p1");
  });

  test("up and down stay in the column; left and right change column", async ({ page, search }) => {
    await search.open("https://www.google.com/search?q=cats&udm=2");
    await search.press("ArrowDown");
    await search.expectSelected("#c1p2");
    await search.press("ArrowRight");
    await search.expectSelected("#c2p2");
    await search.press("ArrowRight", "ArrowRight");
    await search.expectSelected("#c3p2");
    await search.press("ArrowUp");
    await search.expectSelected("#c3p1");
    await search.press("ArrowLeft");
    await search.expectSelected("#c2p1");
    await search.press("Enter");
    await expect(page).toHaveURL("https://example.com/photo/c2p1");
  });
});
