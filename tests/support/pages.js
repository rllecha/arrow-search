// Small copies of Google's and DuckDuckGo's markup: only the ids, attributes and
// sizes the extension relies on. When a site changes its markup and content.js
// follows, update these too.

const html = (body, { lang = "en", style = "" } = {}) => `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><title>Search</title><style>
  body { margin: 0; background: #fff; font: 14px/20px Arial, sans-serif; }
  #rcnt { display: flex; gap: 40px; margin-left: 100px; }
  #center_col { width: 640px; }
  #rhs { width: 360px; }
  .result, .ad { margin: 0 0 30px; min-height: 90px; }
  .row { display: flex; flex-wrap: wrap; gap: 10px; }
  h3 { margin: 0; }
  ${style}
</style></head><body>${body}</body></html>`;

// ---------- Google ----------

const result = (n, extra = "") => `
  <div class="result" id="r${n}">
    <a href="https://example.com/${n}"><h3>Result ${n}</h3></a><p>Text of result ${n}</p>${extra}
  </div>`;

const results = (from, to) => {
  let out = "";
  for (let n = from; n <= to; n++) out += result(n);
  return out;
};

function google(main, { side = "", above = "", below = "", prev = "", next = "", ...page } = {}) {
  return html(
    `<header style="display: flex; height: 60px">
      <form role="search" action="/search"><textarea name="q">cats</textarea></form>
    </header>
    <div id="rcnt">
      ${above}
      <div id="center_col">
        <div id="search"><div id="rso">${main}</div></div>
        <div id="botstuff">${below}</div>
        ${prev && `<a id="pnprev" href="${prev}">Previous</a>`}
        ${next && `<a id="pnnext" href="${next}">Next</a>`}
      </div>
      ${side && `<div id="rhs">${side}</div>`}
    </div>`,
    page
  );
}

const aiSummary = `<div id="ai"><div data-aioc="1" style="height: 200px">AI summary</div></div>`;

// Six images in two rows of three.
const imageBlock = `
  <div id="images" data-iu="1"><div class="row">${[1, 2, 3, 4, 5, 6]
    .map(
      (n) => `<div data-preview-id="p${n}" id="i${n}" style="width: 200px; height: 120px">
        <a href="https://example.com/image/${n}"><img alt="Image ${n}" src="/thumb-200x120.png" width="200" height="120"></a>
      </div>`
    )
    .join("")}</div></div>`;

const thumbnail = (id) =>
  `<div data-snf="1" data-sncf="0,1"><img id="${id}" src="/thumb-92x92.png" width="92" height="92"></div>`;

// Four stories in two rows of two.
const newsBlock = `
  <g-section-with-header id="news" style="display: block"><div class="row">${[1, 2, 3, 4]
    .map(
      (n) => `<div data-news-doc-id="n${n}" style="width: 300px; height: 110px">
        <a id="n${n}" href="https://example.com/news/${n}" style="display: block; height: 100px">
          <div role="heading">Story ${n}</div></a>
      </div>`
    )
    .join("")}</div></g-section-with-header>`;

// Google wraps each video in an element without a box of its own.
const video = (id, url, width, height) => `
  <div id="${id}" style="flex: none; width: ${width}px; height: ${height}px">
    <div data-surl="${url}" style="display: contents">
      <div data-vll="1" style="height: 60px; background: #ccc"></div><a href="${url}"><span role="heading">${id}</span></a>
    </div>
  </div>`;

const videoBlock = `
  <div id="videos" style="display: grid; gap: 20px; margin-bottom: 30px">${[1, 2]
    .map((n) => video(`v${n}`, `https://www.youtube.com/watch?v=${n}`, 600, 100))
    .join("")}</div>`;

// A strip that scrolls sideways: only the first four fit. The second is from TikTok.
const shortVideoBlock = `
  <div id="shorts" style="margin-bottom: 30px">
    <div id="strip" style="display: flex; gap: 16px; width: 640px; overflow-x: auto">${[1, 2, 3, 4, 5, 6, 7]
      .map((n) => video(`s${n}`, n === 2 ? "https://www.tiktok.com/@a/video/2" : `https://www.youtube.com/shorts/${n}`, 148, 200))
      .join("")}</div>
  </div>`;

const wikipediaPanel = `
  <div data-attrid="description" id="wiki" style="height: 120px">
    About cats. <a href="https://en.wikipedia.org/wiki/Cat">Wikipedia</a>
  </div>`;

const mapBlock = `
  <div id="map-block">
    <div id="lu_map" style="width: 600px; height: 200px; background: #cde">Map</div>
    <a href="/maps/dir//Pla%C3%A7a+Major,+Vic/data=1">Directions</a>
  </div>`;

const placePanel = `
  <div id="lu_map" style="width: 360px; height: 160px; background: #cde">Map</div>
  <div data-attrid="title">Cafe Central</div>
  <div data-attrid="subtitle">Coffee shop</div>
  <a href="/maps/place/x">12 Main Street</a>`;

const placeList = `
  <div data-ullb="1" id="places">
    <div role="region" id="places-map" style="width: 600px; height: 200px; background: #cde"></div>
    <div role="button" id="place1" style="width: 600px; height: 100px">Cafe One<br>4.5 · €10 · Cafe<br>7 High Street<br>Closes 20:00</div>
    <div role="button" id="place2" style="width: 600px; height: 100px">Cafe Two<br>4.1 · Cafe</div>
  </div>`;

// `ignored` clicks do nothing, as when Google's own code hasn't loaded yet.
const adBlock = (ignored = 0) => `
  <div id="ads" data-c="1" data-e="1" data-s="1" style="overflow: hidden">
    <div data-hb="1"><div role="button" id="ads-button" aria-controls="ads-list" style="height: 40px">Hide sponsored results</div></div>
    <div id="ads-list"><div class="ad"><a href="https://ads.example.com/"><span role="heading">Ad</span></a></div></div>
  </div>
  <script>
    let ignored = ${ignored};
    document.getElementById("ads-button").addEventListener("click", () => {
      if (ignored-- > 0) return;
      const list = document.getElementById("ads-list");
      list.hidden = !list.hidden;
    });
  </script>`;

// The Images tab: three columns of pictures of uneven height. Like Google, it adds
// the address of the original to a picture's link when the mouse is over it.
const imagesTab = (original = (n) => `https://images.example.com/original-800x600.png?${n}`) => {
  const heights = [[200, 260, 180], [240, 200, 220], [180, 240, 200]];
  const columns = heights.map((column, c) => `<div style="width: 220px">${column
    .map((height, i) => {
      const id = `c${c + 1}p${i + 1}`;
      return `<div id="${id}" data-docid="${id}" data-lpage="https://example.com/photo/${id}" style="width: 210px; height: ${height}px; margin-bottom: 10px">
        <a data-original="${original(id)}"><img alt="${id}" src="/thumb-210x${height}.png" width="210" height="${height}"></a></div>`;
    })
    .join("")}</div>`);
  return google(`<div style="display: flex">${columns.join("")}</div>
    <script>
      document.addEventListener("mouseover", (e) => {
        const link = e.target.closest?.("a[data-original]");
        if (!link?.dataset.original) return;
        const id = link.parentElement.dataset.docid;
        link.href = "/imgres?" + new URLSearchParams({ imgurl: link.dataset.original, docid: id });
      });
    </script>`);
};

// ---------- DuckDuckGo ----------

const DUCK_STYLE = { style: "body { margin: 0 100px; }" };

const duckResult = (n) => `
  <article data-testid="result" class="result" id="r${n}">
    <a data-testid="result-title-a" href="https://example.com/${n}">Result ${n}</a><p>Text of result ${n}</p>
  </article>`;

// "More results" adds three results to the same page, after a moment.
const duckDuckGo = () => html(`
  <input name="q" value="cats">
  <article data-testid="ad" class="ad"><a data-testid="result-title-a" href="https://ads.example.com/">Ad</a></article>
  <div id="list">${duckResult(1)}${duckResult(2)}${duckResult(3)}</div>
  <button id="more-results">More results</button>
  <script>
    let last = 3;
    document.getElementById("more-results").addEventListener("click", () => setTimeout(() => {
      for (let i = 0; i < 3; i++) {
        last++;
        document.getElementById("list").insertAdjacentHTML("beforeend", ${JSON.stringify(duckResult("N"))}.replaceAll("N", last));
      }
    }, 150));
  </script>`, DUCK_STYLE);

const duckDuckGoHtml = (start) => {
  const item = (n) => `<div class="result" id="r${n}"><h2><a class="result__a" href="https://example.com/${n}">Result ${n}</a></h2></div>`;
  const nav = (label, s) => `<div class="nav-link"><form action="/html/"><input type="hidden" name="s" value="${s}"><input type="submit" value="${label}"></form></div>`;
  return html(`
    <form><input name="q" value="cats"></form>
    <div class="result result--ad" id="ad"><h2><a class="result__a" href="https://ads.example.com/">Ad</a></h2></div>
    ${item(start + 1)}${item(start + 2)}
    ${start ? nav("Previous", start - 2) : ""}${nav("Next", start + 2)}`, DUCK_STYLE);
};

module.exports = {
  html, result, results, google, aiSummary, imageBlock, thumbnail, newsBlock, videoBlock, shortVideoBlock,
  wikipediaPanel, mapBlock, placePanel, placeList,
  adBlock, imagesTab, duckDuckGo, duckDuckGoHtml,
};
