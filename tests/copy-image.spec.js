const { test, expect } = require("./support/test");
const { google, result, imageBlock, imagesTab } = require("./support/pages");

const IMAGES_TAB = "https://www.google.com/search?q=cats&udm=2";

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "https://www.google.com" });
});

// The size tells which image it is.
const copiedSize = (page) =>
  page.evaluate(async () => {
    const [item] = await navigator.clipboard.read();
    const bitmap = await createImageBitmap(await item.getType("image/png"));
    return `${bitmap.width}x${bitmap.height}`;
  });

test("copies the original from the Images tab, without cookies or referrer", async ({ context, page, site, search }) => {
  await context.addCookies([
    { name: "session", value: "secret", domain: "images.example.com", path: "/", secure: true, sameSite: "None" },
  ]);
  site.google(imagesTab());
  await search.open(IMAGES_TAB);
  expect(site.requests.filter((r) => r.serviceWorker())).toEqual([]); // nothing before the shortcut

  await search.press("ArrowDown", "Control+c");
  await expect(search.chip).toHaveText("Copied ✓ 800 × 600");
  expect(await copiedSize(page)).toBe("800x600");

  const downloads = site.requests.filter((r) => r.serviceWorker());
  expect(downloads.map((r) => r.url())).toEqual(["https://images.example.com/original-800x600.png?c1p2"]);
  const headers = await downloads[0].allHeaders();
  expect(headers).not.toHaveProperty("cookie");
  expect(headers).not.toHaveProperty("referer");
});

test("copies the preview when the original can't be downloaded", async ({ page, site, search }) => {
  site.google(imagesTab());
  site.serve((url) => url.hostname === "images.example.com", () => ({ status: 403, body: "no" }));
  await search.open(IMAGES_TAB);
  await search.press("Control+c");
  await expect(search.chip).toHaveText("Preview copied · 210 × 200");
  expect(await copiedSize(page)).toBe("210x200");
});

test("copies the preview when Google gives no original", async ({ page, site, search }) => {
  site.google(imagesTab(() => ""));
  await search.open(IMAGES_TAB);
  await search.press("Control+c");
  await expect(search.chip).toHaveText("Preview copied · 210 × 200");
  expect(await copiedSize(page)).toBe("210x200");
});

test("Cmd+C works like Ctrl+C", async ({ site, search }) => {
  site.google(google(result(1) + imageBlock));
  await search.open();
  await search.press("Control+i", "Meta+c");
  await expect(search.chip).toHaveText("Copied ✓ 200 × 120");
});

test("the shortcut does nothing on a result that isn't an image", async ({ site, search }) => {
  site.google(google(result(1) + imageBlock));
  await search.open();
  await search.press("Control+c");
  await expect(search.chip).toBeHidden();
  expect(site.requests.filter((r) => r.serviceWorker())).toEqual([]);
});

test("copies an image among the results", async ({ page, site, search }) => {
  site.google(google(result(1) + imageBlock));
  await search.open();
  await search.press("Control+i");
  await search.expectSelected("#i1");
  await search.press("Control+c");
  await expect(search.chip).toHaveText("Copied ✓ 200 × 120");
  expect(await copiedSize(page)).toBe("200x120");
  await expect(search.chip).toBeHidden(); // the message goes away
});

test("copies an image kept on another server", async ({ page, site, search }) => {
  site.google(google(result(1) + imageBlock.replaceAll("/thumb-200x120", "https://cdn.example.com/thumb-200x120")));
  await search.open();
  await search.press("Control+i", "Control+c");
  await expect(search.chip).toHaveText("Copied ✓ 200 × 120");
  expect(await copiedSize(page)).toBe("200x120");
});

test("says so when nothing can be copied", async ({ site, search }) => {
  site.google(google(result(1) + imageBlock.replaceAll("/thumb-200x120.png", "https://cdn.example.com/broken")));
  await search.open();
  await search.press("Control+i", "Control+c");
  await expect(search.chip).toHaveText("Couldn't copy");
});

test("selected text is still copied as text", async ({ page, site, search }) => {
  site.google(google(result(1) + imageBlock));
  await search.open();
  await search.press("Control+i");
  await page.evaluate(() => getSelection().selectAllChildren(document.querySelector("#r1 p")));
  await search.press("ControlOrMeta+c");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("Text of result 1");
});

test.describe("addresses the service worker may download from", () => {
  const check = (worker, url) => worker.evaluate((u) => { try { return checkedUrl(u).href; } catch { return "refused"; } }, url);

  test("public HTTPS sites, upgrading HTTP", async ({ worker }) => {
    expect(await check(worker, "https://images.example.com/a.png")).toBe("https://images.example.com/a.png");
    expect(await check(worker, "http://images.example.com/a.png")).toBe("https://images.example.com/a.png");
  });

  for (const url of [
    "https://localhost/a.png",
    "https://router.local/a.png",
    "https://wiki.internal/a.png",
    "https://192.168.1.1/a.png",
    "https://[::1]/a.png",
    "https://intranet/a.png",
    "https://example.com:8443/a.png",
    "file:///etc/passwd",
    "data:image/png;base64,AA==",
  ]) {
    test(`not ${url}`, async ({ worker }) => {
      expect(await check(worker, url)).toBe("refused");
    });
  }

  test("only images are accepted", async ({ site, worker }) => {
    site.serve((url) => url.hostname === "example.com", "<p>private page</p>");
    const error = await worker.evaluate(() => fetchImage("https://example.com/").then(() => "accepted", String));
    expect(error).toContain("not an image");
  });

  for (const declared of [true, false]) {
    test(`images over the limit are refused when their size is ${declared ? "declared" : "not declared"}`, async ({ worker }) => {
      const error = await worker.evaluate((declared) => {
        const headers = { "content-type": "image/png" };
        if (declared) headers["content-length"] = String(MAX_BYTES + 1);
        const body = new Uint8Array(declared ? 1 : MAX_BYTES + 1);
        globalThis.fetch = async () => new Response(body, { headers });
        return fetchImage("https://example.com/a.png").then(() => "accepted", String);
      }, declared);
      expect(error).toContain("too large");
    });
  }
});
