const { test, expect } = require("./support/test");

test("ships an icon of each size in the manifest", async ({ worker }) => {
  const sizes = await worker.evaluate(async () => {
    const found = {};
    for (const [size, file] of Object.entries(chrome.runtime.getManifest().icons || {})) {
      const image = await createImageBitmap(await (await fetch(chrome.runtime.getURL(file))).blob());
      found[size] = `${image.width}x${image.height}`;
    }
    return found;
  });
  expect(sizes).toEqual({ 16: "16x16", 32: "32x32", 48: "48x48", 128: "128x128" });
});
