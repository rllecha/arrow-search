// Pages may not read images from other servers, so the images the user copies are
// fetched here: the original from its own site, or Google's preview of it.
// Nothing is fetched until the user presses the copy shortcut.
const MAX_BYTES = 40 * 1024 * 1024;

function checkedUrl(text) {
  const url = new URL(text);
  if (url.protocol === "http:") url.protocol = "https:";
  const publicName = /\.[a-z][a-z0-9-]*$/i.test(url.hostname) && !/\.(local|localhost|internal|lan|home|test)$/i.test(url.hostname);
  if (url.protocol !== "https:" || !publicName || url.port) throw new Error("address not allowed");
  return url;
}

async function fetchImage(text) {
  const response = await fetch(checkedUrl(text), {
    credentials: "omit", // never send the user's cookies
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(12000),
  });
  const type = response.headers.get("content-type") || "";
  if (!response.ok || !type.startsWith("image/")) throw new Error(`not an image (${response.status})`);
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("image too large");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > MAX_BYTES) throw new Error("image too large");
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { type, base64: btoa(binary) };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || message?.type !== "fetch-image") return false;
  fetchImage(message.url).then(reply, (error) => reply({ error: String(error) }));
  return true; // reply comes later
});
