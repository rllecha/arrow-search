const path = require("node:path");
const { test: base, chromium, expect } = require("@playwright/test");
const { png } = require("./png");

const EXTENSION = path.resolve(process.env.EXTENSION_DIR || path.join(__dirname, "../../build/arrow-search"));
const GOOGLE = "https://www.google.com/search?q=cats";

// Each test gets its own Chrome profile with the extension, and no real network:
//   site.serve(test, body)  answers matching requests; the newest match wins
//   site.requests           every request made, by pages and by the service worker
const test = base.extend({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext("", {
      // Branded Chrome no longer accepts --load-extension; Playwright's "chromium"
      // channel is Chrome for Testing, in the headless mode that runs extensions.
      channel: "chromium",
      args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
      viewport: { width: 1280, height: 800 },
      reducedMotion: "reduce", // instant scrolling
    });
    await use(context);
    await context.close();
  },

  site: async ({ context }, use) => {
    const handlers = [];
    const requests = [];
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      requests.push(request);
      const body = handlers.find((h) => h.matches(url))?.body;
      if (body !== undefined) {
        const answer = typeof body === "function" ? body(url) : body;
        return route.fulfill(typeof answer === "string" ? { contentType: "text/html", body: answer } : answer);
      }
      // "/anything-200x120.png" is an image of that size.
      const size = url.pathname.match(/-(\d+)x(\d+)\.png$/);
      if (size) return route.fulfill({ contentType: "image/png", body: png(+size[1], +size[2]) });
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><title>Other page</title>${url.hostname}` });
    });
    await use({
      requests,
      serve: (matches, body) => handlers.unshift({ matches, body }),
      // All of Google Search, whatever the domain and parameters.
      google: (body) =>
        handlers.unshift({ matches: (u) => u.hostname.startsWith("www.google.") && u.pathname === "/search", body }),
    });
  },

  search: async ({ page }, use) => {
    await use(new SearchPage(page));
  },

  worker: async ({ context }, use) => {
    await use(context.serviceWorkers()[0] || (await context.waitForEvent("serviceworker")));
  },
});

class SearchPage {
  constructor(page) {
    this.page = page;
    this.ring = page.locator("#arrow-search-ui .ring");
    this.chip = page.locator("#arrow-search-ui .chip");
    this.bar = page.locator("#arrow-search-ui .bar");
    this.proxy = page.locator("#arrow-search-ui .proxy");
    this.box = page.locator('[name="q"]');
  }

  async open(url = GOOGLE) {
    await this.page.goto(url);
    await expect(this.ring).toBeVisible();
  }

  async press(...keys) {
    for (const key of keys) await this.page.keyboard.press(key);
  }

  toggle(name) {
    return this.page.locator("#arrow-search-toggles").getByRole("switch", { name });
  }

  // The outline surrounds this element, and only it.
  async expectSelected(selector) {
    await expect
      .poll(
        async () => {
          const ring = await this.ring.boundingBox();
          const target = await this.page.locator(selector).boundingBox();
          if (!ring || !target) return "nothing";
          const gaps = [
            target.x - ring.x,
            target.y - ring.y,
            ring.x + ring.width - target.x - target.width,
            ring.y + ring.height - target.y - target.height,
          ];
          return gaps.every((gap) => gap >= 3 && gap <= 12) ? "selected" : `gaps: ${gaps.map(Math.round)}`;
        },
        { message: `${selector} should be selected` }
      )
      .toBe("selected");
  }
}

module.exports = { test, expect, GOOGLE };
