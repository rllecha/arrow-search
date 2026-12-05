(() => {
  "use strict";

  const isGoogle = location.hostname.startsWith("www.google.");
  const HINTS_KEY = "arrow-search-hide-hints";
  const LAND_LAST_KEY = "arrow-search-land-last"; // set when going back a page with ArrowUp

  // Ads live outside these selectors, so they are never selected.
  const SITE = isGoogle
    ? {
        links: "#search a h3, #botstuff a h3",
        map: "#lu_map", // Google Maps preview
        grid: "#rcnt [data-iu]", // the "Images" block
        tile: "[data-preview-id]", // one image in it
        wiki: '#rhs [data-attrid$="description" i] a[href*=".wikipedia.org/"]', // source of the side panel's text
        places: "#rcnt [data-ullb]", // a "Locations" list: a map with places under it
        video: "#rso > div:not(:has(a h3)) [data-surl]:has([data-vll])", // in "Videos" and "Short videos"
        news: "#rcnt [data-news-doc-id]", // a story in "Top stories" or on the News tab
        photo: "#rcnt [data-docid][data-lpage]", // a picture on the Images tab
        thumb: '[data-snf][data-sncf="0,1"] img', // pictures beside a result
        root: "#rso, #search, #botstuff",
        next: "#pnnext",
        prev: "#pnprev",
      }
    : {
        links:
          'article[data-testid="result"] a[data-testid="result-title-a"], .result:not(.result--ad) a.result__a',
        root: "body",
        next: '#more-results, .nav-link input[type="submit"][value="Next"]',
        prev: '.nav-link input[type="submit"][value="Previous"]',
      };

  // Everything the arrows can select, in page order:
  //   { key, box, link }                     a web result
  //   { key, box, url, isMap }               a map preview, or a place in a "Locations" list
  //     with isRow for those places, and isPanel for the place in the side panel
  //   { key, box, link, isPanel }            the Wikipedia text in the side panel
  //   { key, box, url, img, grid }           an image in the "Images" block
  //   { key, box, url, img, thumbOf }        a picture beside the result `thumbOf`
  //   { key, box, link, grid }               a news story
  //   { key, box, url, grid, isVideo }       a video
  //   { key, box, url, img, grid, photo }    a picture on the Images tab
  // `key` is the element that identifies the item between refreshes.
  let results = [];
  let current = -1;
  let home = 0; // index selected when the page opens
  let panelFrom = null; // key of the item the side panel was entered from
  let notice = null; // short message on the selected item: { key, text }
  let touched = false; // true once the user has moved the selection
  let scrollGoal = null; // where a smooth scroll in progress will end
  let ui = null;
  let landLast = false; // keep the last result selected until the page has loaded
  let advanceUntil = 0; // while in the future, jump to the next result once it loads

  // ---------- finding results ----------

  function isImagePage() {
    const p = new URLSearchParams(location.search);
    return p.get("udm") === "2" || p.get("tbm") === "isch" || p.get("iax") === "images";
  }

  function isVisible(el) {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.checkVisibility({ visibilityProperty: true });
  }

  // The result's card is the largest ancestor that holds no other result.
  // This avoids depending on Google's ever-changing class names.
  function cardFor(link, links) {
    const card = link.closest('article[data-testid="result"], .result');
    if (card) return card;
    let box = link;
    while (
      box.parentElement &&
      !box.parentElement.matches(SITE.root) &&
      !links.some((l) => l !== link && box.parentElement.contains(l))
    ) {
      box = box.parentElement;
    }
    return box;
  }

  // Google hides #lu_map (visibility) once its interactive map covers it, but the
  // element keeps its size and position, so only the size tells if a map is there.
  function findMap() {
    if (!SITE.map || !isAllTab()) return null;
    return (
      [...document.querySelectorAll(SITE.map)].find((el) => el.offsetWidth > 60 && el.offsetHeight > 40) || null
    );
  }

  // The top of the side panel: photos, map, name and type. No single element holds
  // just those, so measure them together.
  function panelBox(map) {
    const panel = map.closest("#rhs");
    const parts = [map, ...panel.querySelectorAll('[data-attrid="title"], [data-attrid="subtitle"]')];
    return {
      getBoundingClientRect() {
        const rects = parts.map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height);
        const left = Math.min(...rects.map((r) => r.left));
        const top = Math.min(...rects.map((r) => r.top));
        const right = Math.max(...rects.map((r) => r.right));
        const bottom = Math.max(...rects.map((r) => r.bottom));
        return new DOMRect(left, top, right - left, bottom - top);
      },
    };
  }

  // The side panel's description, which opens its Wikipedia article. Google keeps a
  // second, hidden link for the folded text, so the block is the key.
  function wikiText() {
    if (!SITE.wiki || !isAllTab()) return null;
    const link = [...document.querySelectorAll(SITE.wiki)].find(isVisible);
    const box = link?.closest("[data-attrid]");
    return link ? { key: box, box, link, isPanel: true } : null;
  }

  // The exact place comes from the "Directions" button next to the map, or from
  // the name and address in the side panel. Otherwise, use the search itself.
  function mapUrl(map) {
    let place = new URLSearchParams(location.search).get("q") || "";
    const panel = map.closest("#rhs");
    const name = panel?.querySelector('[data-attrid="title"]')?.textContent.trim();
    if (name) {
      const address = panel.querySelector('a[href*="/maps/place/"]')?.textContent.trim();
      place = address ? `${name}, ${address}` : name;
    }
    let block = map;
    while (block.parentElement && !block.parentElement.matches("#rso, #rhs, #center_col, #rcnt, body")) {
      block = block.parentElement;
    }
    const directions = block.querySelector('a[href*="/maps/dir/"]');
    const match = directions?.href.match(/\/maps\/dir\/[^/?]*\/([^/?]+)/);
    if (match && !match[1].startsWith("@") && !match[1].startsWith("data=")) {
      try {
        place = decodeURIComponent(match[1].replace(/\+/g, " "));
      } catch {}
    }
    return mapsSearch(place);
  }

  function mapsSearch(place) {
    return new URL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`).href;
  }

  // "Locations" lists: the map searches Google Maps for the same words, and each
  // place opens by name and address. Closed lists have no size, so they are skipped.
  function placeLists() {
    if (!SITE.places || !isAllTab()) return [];
    const q = new URLSearchParams(location.search).get("q") || "";
    return [...document.querySelectorAll(SITE.places)].flatMap((list) => {
      // Google swaps the map's picture for an interactive one, so the list is the key.
      const map = [...list.querySelectorAll('[role="region"], img')].find(
        (el) => el.offsetWidth > 400 && el.offsetHeight > 100 && el.offsetHeight < 500
      );
      if (!map) return []; // other folding blocks, such as related questions
      const rows = [...list.querySelectorAll('a[href], [role="button"]')].filter(
        (el) =>
          el.offsetWidth > 400 && el.offsetHeight > 85 && el.offsetHeight < 260 &&
          !map.contains(el) && !el.contains(map) && !el.parentElement.closest('a[href], [role="button"]')
      );
      return [
        { key: list, box: map, url: mapsSearch(q), isMap: true },
        ...rows.map((row) => ({ key: row, box: row, url: mapsSearch(placeIn(row)), isMap: true, isRow: true })),
      ];
    });
  }

  // "Name, address" from a row's text: name, rating, type, address, opening hours.
  function placeIn(row) {
    const parts = row.innerText.split(/\n|\s·\s/).map((t) => t.trim()).filter((t) => t && t !== "·");
    const address = parts.slice(1).find(
      (t) =>
        /\d/.test(t) && /\p{L}{2}/u.test(t) && // a street and a number
        !/^\d+[.,]\d/.test(t) && // rating
        !/[€$£]/.test(t) && // price
        !/\d[:.]\d\d/.test(t) && !/\b24\s*(h|hours|horas|hores|heures|ore|stunden)\b/i.test(t) // hours
    );
    return address ? `${parts[0]}, ${address}` : parts[0];
  }

  function insertInPageOrder(item) {
    const after = results.findIndex(
      (x) => item.key.compareDocumentPosition(x.key) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    results.splice(after < 0 ? results.length : after, 0, item);
  }

  // Both return nothing while images are switched off, since hidden images have no size.
  function imageTiles() {
    if (!SITE.grid || !isAllTab()) return [];
    return [...document.querySelectorAll(SITE.grid)]
      .filter((grid) => !grid.closest("#rhs"))
      .flatMap((grid) =>
        [...grid.querySelectorAll(SITE.tile)].map((tile) => {
          const img = [...tile.querySelectorAll("img")].find((i) => i.offsetWidth >= 40);
          const url = tile.querySelector("a[href]")?.href;
          return img && url && { key: tile, box: tile, url, img, grid };
        })
      )
      .filter(Boolean);
  }

  function newsStories() {
    if (!SITE.news || isImagePage()) return [];
    const links = [...document.querySelectorAll(SITE.news)]
      .filter((story) => !story.closest("#rhs"))
      .map((story) => [...story.querySelectorAll("a[href]")].find((a) => a.querySelector('[role="heading"]')))
      .filter((a, i, all) => a && all.indexOf(a) === i && isVisible(a));
    return links.map((link) => ({
      key: link,
      link,
      box: link,
      grid: link.closest("g-section-with-header") || document.body,
    }));
  }

  function videos() {
    if (!SITE.video || !isAllTab()) return [];
    return [...document.querySelectorAll(SITE.video)].flatMap((video) => {
      const url = video.getAttribute("data-surl");
      // The element itself has no box (display: contents); its parent is the tile.
      const tile = video.parentElement;
      const box = tile.querySelectorAll("[data-surl]").length === 1 ? tile : video.firstElementChild;
      if (!/^https?:/.test(url) || !box?.offsetWidth) return [];
      return [{ key: video, box, url, grid: video.closest("#rso > div"), isVideo: true }];
    });
  }

  function photos() {
    return [...document.querySelectorAll(SITE.photo)]
      .map((tile) => {
        const img = [...tile.querySelectorAll("img")].find((i) => i.offsetWidth >= 80);
        const url = tile.getAttribute("data-lpage");
        return img && /^https?:/.test(url) && { key: tile, box: tile, url, img, grid: document.body, photo: true };
      })
      .filter(Boolean);
  }

  function thumbsIn(box, link) {
    if (!SITE.thumb || !isAllTab()) return [];
    return [...box.querySelectorAll(SITE.thumb)]
      .filter((img) => img.offsetWidth >= 40)
      .map((img) => ({ key: img, box: img, url: img.closest("a[href]")?.href || link.href, img, thumbOf: link }));
  }

  function refresh() {
    if (isGoogle) {
      applyHiding();
      placeToggles();
    }
    const previous = results[current];
    let links = [];
    if (!isImagePage()) {
      links = [...document.querySelectorAll(SITE.links)]
        .map((el) => el.closest("a[href]"))
        .filter((a, i, all) => a && all.indexOf(a) === i && isVisible(a));
    }
    results = isGoogle && isImagePage() ? photos() : links.flatMap((link) => {
      const box = cardFor(link, links);
      return [{ key: link, link, box }, ...thumbsIn(box, link)];
    });

    for (const item of [...imageTiles(), ...newsStories(), ...videos(), ...placeLists()]) insertInPageOrder(item);

    // Side panel: reached with ArrowRight, or ArrowUp from the first result.
    const panel = [];
    const map = findMap();
    if (map) {
      const item = { key: map, box: map, url: mapUrl(map), isMap: true };
      if (map.closest("#rhs")) {
        panel.push({ ...item, box: panelBox(map), isPanel: true });
      } else {
        insertInPageOrder(item);
      }
    }
    const wiki = wikiText();
    if (wiki) panel.push(wiki);
    home = results.length ? panel.length : 0;
    results.unshift(...panel);

    const indexOf = (key) => (key ? results.findIndex((x) => x.key === key) : -1);
    const kept = indexOf(previous?.key);
    if (!results.length) current = -1;
    else if (!touched) current = home; // parts of the page may load late
    else if (kept >= 0) current = kept;
    // The selected image or video was hidden: go to its result, or the one before it.
    else if (previous?.img || previous?.isVideo) {
      const before = results.findLastIndex(
        (x) => !x.isPanel && x.key.compareDocumentPosition(previous.key) & Node.DOCUMENT_POSITION_FOLLOWING
      );
      const owner = indexOf(previous.thumbOf);
      current = owner >= 0 ? owner : Math.max(before, home);
    }
    else current = Math.min(Math.max(current, 0), results.length - 1);

    if (landLast && results.length && !isTypingTarget(document.activeElement)) {
      select(results.findLastIndex((x) => !x.thumbOf), true);
      return;
    }

    if (Date.now() < advanceUntil && kept >= 0 && current < results.length - 1) {
      advanceUntil = 0;
      if (!isTypingTarget(document.activeElement)) {
        select(current + 1);
        return;
      }
    }
    draw();
  }

  // ---------- UI ----------

  // Follow the site's own theme setting, which can differ from the system's.
  function isDarkPage() {
    const rgb = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g).map(Number);
    return rgb[3] !== 0 && rgb[0] + rgb[1] + rgb[2] < 384;
  }

  function createUI() {
    const host = document.createElement("div");
    host.id = "arrow-search-ui";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host { all: initial; }
        /* Above the results, below Google's search box and its suggestions (128). */
        .ring {
          position: absolute; z-index: 100; pointer-events: none; box-sizing: border-box;
          border: 2px solid #5b8fc9; border-radius: 12px; background: rgba(91, 143, 201, .08);
          transition: top .12s ease-out, left .12s ease-out, width .12s ease-out, height .12s ease-out;
        }
        .proxy {
          position: fixed; top: 0; left: 0; width: 1px; height: 1px; opacity: 0; pointer-events: none;
        }
        .chip {
          position: absolute; top: 10px; left: 10px; padding: 0 12px; border-radius: 16px;
          background: var(--bar); color: var(--text); box-shadow: 0 1px 6px rgba(0, 0, 0, .3);
          white-space: nowrap; font: 500 13px/32px "Google Sans", Roboto, Arial, sans-serif;
        }
        .chip.right { left: auto; right: 10px; }
        .ring, .bar {
          --bar: #fff; --text: #474747; --key: #f1f3f4; --key-line: #dadce0; --accent: #0b57d0;
        }
        .dark {
          --bar: #363840; --text: #e8eaed; --key: #4a4d56; --key-line: #5f6368; --accent: #a8c7fa;
        }
        .bar {
          position: fixed; z-index: 2147483001; bottom: 16px; left: 50%; transform: translateX(-50%);
          display: flex; gap: 14px; align-items: center; padding: 10px 20px; border-radius: 24px;
          background: var(--bar); color: var(--text); box-shadow: 0 2px 12px rgba(0, 0, 0, .3);
          font: 13px/20px "Google Sans", Roboto, Arial, sans-serif; white-space: nowrap;
          pointer-events: none;
        }
        kbd {
          display: inline-block; min-width: 12px; padding: 0 5px; margin-right: 3px; text-align: center;
          border: 1px solid var(--key-line); border-radius: 6px; background: var(--key);
          color: var(--text); font: 12px/18px "Google Sans", Roboto, Arial, sans-serif;
        }
        .on { color: var(--accent); }
        .on kbd { border-color: var(--accent); color: var(--accent); }
        [hidden] { display: none !important; }
        @media (max-width: 1200px) { .extra { display: none; } }
        @media (prefers-reduced-motion: reduce) { .ring { transition: none; } }
      </style>
      <div class="ring" hidden><span class="chip"></span></div>
      <a class="proxy"></a>
      <div class="bar" hidden>
        <span><kbd>↑</kbd><kbd>↓</kbd>Move</span>
        <span><kbd>↵</kbd>Open</span>
        <span><kbd>⌘</kbd><kbd>↵</kbd>New tab</span>
        <span class="extra"><kbd>/</kbd>Search</span>
        <span class="toggle" data-name="ai" hidden><kbd>⌃</kbd><kbd>A</kbd>Toggle AI</span>
        <span class="toggle" data-name="images" hidden><kbd>⌃</kbd><kbd>I</kbd>Toggle images</span>
        <span class="toggle" data-name="videos" hidden><kbd>⌃</kbd><kbd>V</kbd>Toggle videos</span>
        ${isGoogle ? '<span class="extra"><kbd class="tabkey"></kbd><span class="tabname"></span></span>' : ""}
        <span class="copy" hidden><kbd>⌃</kbd><kbd>C</kbd>Copy</span>
        <span class="extra"><kbd>H</kbd>Hide</span>
      </div>`;
    document.documentElement.append(host);
    return {
      host,
      ring: root.querySelector(".ring"),
      chip: root.querySelector(".chip"),
      copy: root.querySelector(".copy"),
      tabKey: root.querySelector(".tabkey"),
      tabName: root.querySelector(".tabname"),
      proxy: root.querySelector(".proxy"),
      bar: root.querySelector(".bar"),
      toggles: [...root.querySelectorAll(".toggle")],
    };
  }

  function draw() {
    if (!ui) return;
    const item = results[current];
    ui.ring.hidden = !item;
    ui.bar.hidden = !item || localStorage.getItem(HINTS_KEY) === "1";
    const dark = isDarkPage();
    ui.ring.classList.toggle("dark", dark);
    ui.bar.classList.toggle("dark", dark);
    for (const el of ui.toggles) {
      el.hidden = !isAllTab();
      el.classList.toggle("on", shown[el.dataset.name]);
    }
    if (!item) return;

    const note = notice?.key === item.key ? notice.text : item.isMap ? "Google Maps ↵" : item.isVideo ? `${siteName(item.url)} ↵` : "";
    ui.chip.hidden = !note;
    ui.chip.textContent = note;
    ui.chip.classList.toggle("right", !!item.isRow || (!!item.isVideo && item.box.offsetWidth > 400)); // keep the place's name readable
    ui.copy.hidden = !item.img;
    if (ui.tabName) {
      ui.tabKey.textContent = isImagePage() ? "R" : "I";
      ui.tabName.textContent = isImagePage() ? "Results" : "Images tab";
    }
    const r = item.box.getBoundingClientRect();
    const pad = item.img ? 5 : 10;
    Object.assign(ui.ring.style, {
      top: `${r.top + scrollY - pad}px`,
      left: `${Math.max(r.left + scrollX - pad, 2)}px`,
      width: `${r.width + pad * 2}px`,
      height: `${r.height + pad * 2}px`,
    });
  }

  // ---------- actions ----------

  function siteName(url) {
    const host = new URL(url).hostname.replace(/^(www|m)\./, "");
    return { "youtube.com": "YouTube", "youtu.be": "YouTube", "tiktok.com": "TikTok" }[host] || host;
  }

  // Maps, videos and images have their own click handlers on Google's side, so they are
  // opened through a link of ours instead.
  function linkOf(item) {
    if (!item.url) return item.link;
    if (ui.proxy.href !== item.url) ui.proxy.href = item.url;
    ui.proxy.setAttribute("aria-label", item.isMap ? "Google Maps" : item.isVideo ? siteName(item.url) : item.img.alt || "Image");
    return ui.proxy;
  }

  function middle(item) {
    const r = item.box.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // The Images tab has columns of uneven pictures: up and down stay in the column,
  // left and right go to the picture at the most similar height in the next one.
  function photoBeside(item, dx, dy) {
    const from = middle(item);
    const column = item.box.offsetWidth / 2;
    let best;
    let bestScore = Infinity;
    for (const x of results) {
      if (x === item) continue;
      const to = middle(x);
      const across = (to.x - from.x) * (dx || 1);
      const down = (to.y - from.y) * (dy || 1);
      if (dy ? Math.abs(across) > column || down <= 0 : across < column) continue;
      const score = dy ? down : Math.round(across / column) * 1e6 + Math.abs(down);
      if (score < bestScore) [best, bestScore] = [x, score];
    }
    return best;
  }

  // Index reached with ArrowDown (1) or ArrowUp (-1), or -1 at the end of the page.
  function vertical(dir) {
    const item = results[current];
    // The images of the row nearest to height `y`.
    const rowAt = (tiles, y) => tiles.filter((t) => Math.abs(middle(t).y - y) < t.box.offsetHeight / 2);

    if (item.photo) return results.indexOf(photoBeside(item, 0, dir));

    if (item.grid) {
      const from = middle(item);
      const beyond = results.filter(
        (x) => x.grid === item.grid && (middle(x).y - from.y) * dir > item.box.offsetHeight / 2
      );
      if (beyond.length) {
        const ys = beyond.map((x) => middle(x).y);
        const row = rowAt(beyond, dir > 0 ? Math.min(...ys) : Math.max(...ys));
        const distance = (x) => Math.abs(middle(x).x - from.x);
        return results.indexOf(row.reduce((a, b) => (distance(b) < distance(a) ? b : a)));
      }
    }

    let i = item.thumbOf ? results.findIndex((x) => x.key === item.thumbOf) : current;
    do i += dir;
    while (results[i] && (results[i].thumbOf || (item.grid && results[i].grid === item.grid)));
    if (!results[i]) return -1;
    // Coming from below, enter the image block at the start of its last row.
    if (results[i].grid && dir < 0) {
      const tiles = results.filter((x) => x.grid === results[i].grid);
      return results.indexOf(rowAt(tiles, middle(results[i]).y)[0]);
    }
    return i;
  }

  // Returns false when left/right should change page.
  function horizontal(dir) {
    const item = results[current];
    const panel = results.findIndex((x) => x.isPanel);
    if (item.isPanel) {
      if (dir < 0) {
        const back = results.findIndex((x) => x.key === panelFrom);
        if (results.length > 1) select(back >= 0 ? back : home);
      }
      return true;
    }
    const before = current;
    const handled = sideways(dir);
    // Nothing further right in the results: go to the side panel.
    if (dir > 0 && panel >= 0 && current === before) {
      panelFrom = item.key;
      select(panel);
      return true;
    }
    return handled;
  }

  function sameRow(item, other) {
    return (
      !!item.grid && other?.grid === item.grid &&
      Math.abs(middle(other).y - middle(item).y) < item.box.offsetHeight / 2
    );
  }

  function hasRowNeighbour(index) {
    return sameRow(results[index], results[index - 1]) || sameRow(results[index], results[index + 1]);
  }

  // Moves between images, stories or videos. Returns false if there are none on that side.
  function sideways(dir) {
    const item = results[current];
    if (item.photo) {
      const photo = photoBeside(item, dir, 0);
      if (photo) select(results.indexOf(photo));
      return true;
    }
    const next = results[current + dir];
    if (item.grid && !item.img) {
      // News and videos: move within the row; one alone in its row leaves the keys for paging.
      const stays = hasRowNeighbour(current);
      if (sameRow(item, next)) select(current + dir);
      return stays;
    }
    const entersThumbs = !item.img && dir > 0 && next?.thumbOf === item.key;
    if (!item.img && !entersThumbs) return false;
    const related =
      entersThumbs ||
      (item.grid && next?.grid === item.grid) ||
      (item.thumbOf && (next?.thumbOf === item.thumbOf || next?.key === item.thumbOf));
    if (related) select(current + dir);
    return true; // at the last image, stay there
  }

  // Google adds the address of the original to a picture's link when it is pointed at.
  async function originalOf(item) {
    const id = item.key.getAttribute("data-docid");
    const find = () => {
      for (const a of item.key.querySelectorAll('a[href*="/imgres"]')) {
        const p = new URL(a.href).searchParams;
        if (p.get("imgurl") && [p.get("tbnid"), p.get("docid")].includes(id)) return p.get("imgurl");
      }
      return null;
    };
    for (let i = 0; i < 10 && !find(); i++) {
      if (i === 0) item.img.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    return find();
  }

  function drawPng(source, width, height) {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(source, 0, 0);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("empty image"))), "image/png");
    });
  }

  async function fetchPng(url) {
    const reply = await chrome.runtime.sendMessage({ type: "fetch-image", url });
    if (!reply?.base64) throw new Error(reply?.error || "no image");
    const bytes = Uint8Array.from(atob(reply.base64), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: reply.type }));
    return { blob: await drawPng(bitmap, bitmap.width, bitmap.height), size: `${bitmap.width} × ${bitmap.height}` };
  }

  // The original when there is one, or else the preview shown on the page.
  async function imageToCopy(item) {
    if (item.photo) {
      try {
        const original = await originalOf(item);
        if (original) return { ...(await fetchPng(original)), original: true };
      } catch (error) {
        console.info("[Arrow Search] original not available, copying the preview:", error);
      }
    }
    const { img } = item;
    try {
      const blob = await drawPng(img, img.naturalWidth, img.naturalHeight);
      return { blob, size: `${img.naturalWidth} × ${img.naturalHeight}` };
    } catch {
      // The browser blocks reading images from another server: fetch it instead.
      return fetchPng(img.currentSrc || img.src);
    }
  }

  function notify(item, text, duration) {
    const mine = { key: item.key, text };
    notice = mine;
    draw();
    if (!duration) return;
    setTimeout(() => {
      if (notice !== mine) return;
      notice = null;
      draw();
    }, duration);
  }

  async function copyImage(item) {
    notify(item, "Copying…");
    try {
      const image = imageToCopy(item);
      // Called right away, while the key press still allows using the clipboard.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": image.then((i) => i.blob) })]);
      const { size, original } = await image;
      notify(item, item.photo && !original ? `Preview copied · ${size}` : `Copied ✓ ${size}`, 2000);
    } catch (error) {
      console.warn("[Arrow Search] could not copy the image:", error);
      notify(item, "Couldn't copy", 2000);
    }
  }

  // Short videos are in a strip that scrolls sideways.
  function showInCarousel(box) {
    let strip = box.parentElement;
    while (strip && strip.id !== "rso") {
      if (strip.scrollWidth > strip.clientWidth + 5 && /auto|scroll/.test(getComputedStyle(strip).overflowX)) break;
      strip = strip.parentElement;
    }
    if (!strip || strip.id === "rso") return;
    const view = strip.getBoundingClientRect();
    const tile = box.getBoundingClientRect();
    const margin = 12;
    if (tile.left < view.left) strip.scrollBy({ left: tile.left - view.left - margin, behavior: "instant" });
    else if (tile.right > view.right) strip.scrollBy({ left: tile.right - view.right + margin, behavior: "instant" });
  }

  function select(index, instant) {
    current = index;
    touched = true;
    const { box, isPanel, isMap } = results[current];
    // Real focus means Enter, Cmd+Enter and Shift+Enter behave natively.
    linkOf(results[current]).focus({ preventScroll: true });
    if (results[current].isVideo) showInCarousel(box);
    draw();

    const r = box.getBoundingClientRect();
    const topLimit = 130; // sticky search header
    const bottomLimit = innerHeight - 80; // hint bar
    // Measure from where a smooth scroll in progress will end, not from mid-way.
    const from = scrollGoal ?? scrollY;
    const top = r.top + scrollY - from;
    if (top < topLimit || top + r.height > bottomLimit) {
      const usable = bottomLimit - topLimit;
      const offset = r.height > usable ? topLimit : topLimit + (usable - r.height) / 2;
      const calm = instant || matchMedia("(prefers-reduced-motion: reduce)").matches;
      const max = document.documentElement.scrollHeight - innerHeight;
      const atTop = index <= home && (!isPanel || isMap); // the Wikipedia text can be further down
      const goal = atTop ? 0 : Math.max(0, Math.min(from + top - offset, max));
      scrollGoal = calm || Math.abs(goal - scrollY) < 1 ? null : goal;
      scrollTo({ top: goal, behavior: calm ? "instant" : "smooth" });
    }
  }

  function clickIfPresent(selector) {
    const el = selector && document.querySelector(selector);
    if (!el) return false;
    el.click();
    return true;
  }

  // Between the Images tab and the main results of the same search.
  function switchImagesTab() {
    const from = new URLSearchParams(location.search);
    const to = new URLSearchParams();
    for (const name of ["q", "hl", "gl"]) if (from.get(name)) to.set(name, from.get(name));
    if (!isImagePage()) to.set("udm", "2");
    location.assign(`/search?${to}`);
  }

  function isTypingTarget(el) {
    return (
      el instanceof Element &&
      (el.isContentEditable ||
        !!el.closest(
          'input, textarea, select, video, audio, [role="textbox"], [role="combobox"], [role="listbox"], [role="menu"], [role="slider"], [role="dialog"]'
        ))
    );
  }

  // Returns true when the key was handled and the page must not see it.
  function handleKey(e) {
    if (e.key !== "ArrowDown") advanceUntil = 0;
    let next;
    switch (e.key) {
      case "ArrowDown":
        next = vertical(1);
        if (next >= 0) {
          select(next, e.repeat);
          return true;
        }
        // Last result: go to the next page. Holding the key down stops here.
        if (Date.now() < advanceUntil) return true; // already loading
        if (e.repeat || !clickIfPresent(SITE.next)) return false;
        // DuckDuckGo appends the next page in place, so refresh() moves on to it.
        if (!isGoogle) advanceUntil = Date.now() + 5000;
        return true;
      case "ArrowUp":
        next = vertical(-1);
        if (next >= 0) {
          select(next, e.repeat);
          return true;
        }
        // First result: go to the previous Google page, landing on its last result.
        if (!isGoogle || e.repeat || !document.querySelector(SITE.prev)) return false;
        sessionStorage.setItem(LAND_LAST_KEY, String(Date.now()));
        return clickIfPresent(SITE.prev);
      case "ArrowRight":
        return horizontal(1) || (!e.repeat && clickIfPresent(SITE.next));
      case "ArrowLeft":
        return horizontal(-1) || (!e.repeat && clickIfPresent(SITE.prev));
      case "/": {
        const box = document.querySelector('textarea[name="q"], input[name="q"]:not([type="hidden"])');
        if (!box) return false;
        box.focus();
        box.select();
        return true;
      }
      case "i":
      case "I":
      case "r":
      case "R":
        // I opens the Images tab, R goes back to the results.
        if (!isGoogle || e.repeat || isImagePage() !== (e.key.toLowerCase() === "r")) return false;
        switchImagesTab();
        return true;
      case "h":
      case "H":
        if (e.repeat) return true;
        if (localStorage.getItem(HINTS_KEY) === "1") localStorage.removeItem(HINTS_KEY);
        else localStorage.setItem(HINTS_KEY, "1");
        draw();
        return true;
    }
    return false;
  }

  // With Ctrl held, some keyboard setups don't report a plain letter in e.key.
  function letterOf(e) {
    return /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : e.code.replace("Key", "").toLowerCase();
  }

  function toggleFor(e) {
    // Command counts as Control: keyboard remappers such as Karabiner can turn
    // Ctrl+A and Ctrl+I into Cmd+A and Cmd+I before the browser sees them.
    if (e.ctrlKey === e.metaKey || e.altKey || e.shiftKey || !isAllTab()) return undefined;
    return TOGGLES.find((t) => t.key === letterOf(e));
  }

  function onKeyDown(e) {
    if (e.isComposing) return;
    landLast = false; // the user has taken over
    const target = e.composedPath()[0];

    // Checked first so the toggles also work from the search box.
    const toggle = toggleFor(e);
    // In the search box, keep pasting and selecting all the text.
    const forText = toggle?.key === "v" || (e.metaKey && toggle?.key === "a");
    if (toggle && ((target.name === "q" && !forText) || !isTypingTarget(target))) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) {
        flip(toggle.name);
        // Images just switched on from the keyboard: start browsing them.
        if (toggle.name === "images" && shown.images && !isTypingTarget(target)) {
          const first = results.findIndex((x) => x.grid);
          const image = first >= 0 ? first : results.findIndex((x) => x.img);
          if (image >= 0) select(image);
        }
        // Something was hidden: keep the selection in view.
        if (!shown[toggle.name] && touched && current >= 0 && !isTypingTarget(target)) select(current);
        if (toggle.name === "videos" && shown.videos) {
          const video = results.findIndex((x) => x.isVideo);
          if (video >= 0) select(video);
        }
      }
      return;
    }
    if (e.defaultPrevented) return;

    if (isTypingTarget(target)) {
      // Esc leaves the search box so the arrows go back to the results.
      if (e.key === "Escape" && target.name === "q") target.blur();
      return;
    }

    if (e.key.startsWith("Arrow")) refresh();
    const item = results[current];
    if (!item) return;

    // Ctrl+C, or Cmd+C. Selected text is still copied as usual.
    if (letterOf(e) === "c" && e.ctrlKey !== e.metaKey && !e.altKey && !e.shiftKey) {
      if (!item.img || !getSelection().isCollapsed) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) copyImage(item);
      return;
    }

    if (e.key === "Enter") {
      if (e.altKey) return;
      const link = linkOf(item);
      if (target === link) {
        // Keep the site's own shortcuts out; the browser still opens the link.
        e.stopImmediatePropagation();
      } else if (target === document.body || target === document.documentElement) {
        e.preventDefault();
        e.stopImmediatePropagation();
        link.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            view: window,
            metaKey: e.metaKey,
            ctrlKey: e.ctrlKey,
            shiftKey: e.shiftKey,
          })
        );
      }
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.shiftKey && e.key.startsWith("Arrow")) return; // text selection
    if (handleKey(e)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }

  // ---------- Google toggles: AI summary, images and videos ----------

  // `store` is the key in chrome.storage.local, shared by all Google domains.
  const TOGGLES = [
    {
      name: "ai",
      key: "a",
      store: "showAiSummary",
      initial: false,
      icon: "M12 2c.6 5.6 4.4 9.4 10 10-5.6.6-9.4 4.4-10 10-.6-5.6-4.4-9.4-10-10 5.6-.6 9.4-4.4 10-10z",
      labels: {
        en: "AI summary", es: "Resumen de IA", pt: "Resumo de IA", ca: "Resum d'IA",
        fr: "Résumé IA", de: "KI-Übersicht", it: "Riepilogo IA",
      },
    },
    {
      name: "images",
      key: "i",
      store: "showImages",
      initial: false,
      icon: "M19 5v14H5V5h14m0-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-4.86 8.86-3 3.87L9 13.14 6 17h12l-3.86-5.14z",
      labels: {
        en: "Images", es: "Imágenes", pt: "Imagens", ca: "Imatges",
        fr: "Images", de: "Bilder", it: "Immagini",
      },
    },
    {
      name: "videos",
      key: "v",
      store: "showVideos",
      initial: true,
      icon: "M10 8v8l6-4-6-4zm9-5H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V5h14v14z",
      labels: {
        en: "Videos", es: "Vídeos", pt: "Vídeos", ca: "Vídeos",
        fr: "Vidéos", de: "Videos", it: "Video",
      },
    },
  ];
  const shown = Object.fromEntries(TOGGLES.map((t) => [t.name, t.initial]));
  let toggles = null; // { host, buttons: { ai, images, videos } }

  // AI summaries and image blocks only appear on the "All" tab.
  function isAllTab() {
    const p = new URLSearchParams(location.search);
    return isGoogle && !p.get("udm") && !p.get("tbm");
  }

  // Plain CSS, added before the page renders, so hidden parts never flash in.
  // The AI rules hide the whole block around the summary, never the result list.
  function addHidingStyle() {
    const style = document.createElement("style");
    style.textContent = `
      html[data-arrow-search-hide~="ai"] :is(
        #rcnt > div:has([data-aioc]):not(:has(#center_col)),
        #rcnt > div > div:has([data-aioc]):not(:has(#center_col)):not(#center_col),
        #rso > div:has([data-aioc]):not(:has(a h3, .related-question-pair))
      ) { display: none !important; }

      /* The "Images" block, then the thumbnails beside results. */
      html[data-arrow-search-hide~="images"] :is(
        #rcnt [data-iu],
        #rso [data-snf][data-sncf="0,1"]:has(img)
      ) { display: none !important; }
      /* The "Videos" and "Short videos" blocks, but not web results with a video. */
      html[data-arrow-search-hide~="videos"] #rso > div:has([data-surl] [data-vll]):not(:has(a h3)) {
        display: none !important;
      }
      /* Let the text use the space the thumbnail leaves. */
      html[data-arrow-search-hide~="images"] #rso [data-snf]:has(~ [data-sncf="0,1"] img) {
        grid-column: 1 / -1 !important;
      }`;
    document.documentElement.append(style);
  }

  function applyHiding() {
    const hide = isAllTab() ? TOGGLES.filter((t) => !shown[t.name]).map((t) => t.name).join(" ") : "";
    const root = document.documentElement;
    if (root.getAttribute("data-arrow-search-hide") !== hide) {
      root.setAttribute("data-arrow-search-hide", hide);
    }
  }

  function setShown(name, value) {
    shown[name] = value === true;
    applyHiding();
    toggles?.buttons[name].setAttribute("aria-checked", String(shown[name]));
    if (ui) refresh();
  }

  function flip(name) {
    setShown(name, !shown[name]);
    // Fails only if the extension was reloaded while this tab stayed open.
    try {
      chrome.storage.local.set({ [TOGGLES.find((t) => t.name === name).store]: shown[name] });
    } catch {}
  }

  function createToggles() {
    const lang = document.documentElement.lang.slice(0, 2);
    const host = document.createElement("div");
    host.id = "arrow-search-toggles";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `
      <style>
        :host {
          all: initial; display: flex; flex: 0 0 auto; align-self: center; margin: 0 auto 0 16px;
          --text: #474747; --hover: rgba(60, 64, 67, .08); --icon: #0b57d0;
          --track: #e1e3e1; --line: #747775; --thumb: #747775;
          --on-track: #0b57d0; --on-thumb: #fff;
        }
        :host([dark]) {
          --text: #e8e8e8; --hover: rgba(232, 234, 237, .08); --icon: #a8c7fa;
          --track: transparent; --line: #8e918f; --thumb: #8e918f;
          --on-track: #a8c7fa; --on-thumb: #062e6f;
        }
        button {
          all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 8px;
          height: 40px; padding: 0 12px; border-radius: 20px; cursor: pointer;
          color: var(--text); font: 500 14px/20px "Google Sans", Roboto, Arial, sans-serif;
          white-space: nowrap; user-select: none;
        }
        button:hover { background: var(--hover); }
        button:focus-visible { outline: 2px solid var(--icon); }
        svg { width: 20px; height: 20px; fill: var(--line); transition: fill .15s; }
        .track {
          box-sizing: border-box; position: relative; width: 36px; height: 20px; margin-left: 2px;
          border: 2px solid var(--line); border-radius: 10px; background: var(--track);
          transition: background .15s, border-color .15s;
        }
        .track::after {
          content: ""; position: absolute; top: 3px; left: 3px; width: 10px; height: 10px;
          border-radius: 50%; background: var(--thumb); transition: transform .15s, background .15s;
        }
        [aria-checked="true"] svg { fill: var(--icon); }
        [aria-checked="true"] .track { background: var(--on-track); border-color: var(--on-track); }
        [aria-checked="true"] .track::after {
          background: var(--on-thumb); transform: translateX(16px) scale(1.4);
        }
        @media (max-width: 1760px) {
          :host { margin-left: 12px; }
          .label { display: none; }
          button { gap: 5px; padding: 0 5px; }
          .track { margin-left: 0; }
        }
        @media (prefers-reduced-motion: reduce) { *, *::after { transition: none !important; } }
      </style>`;
    const buttons = {};
    for (const t of TOGGLES) {
      const label = t.labels[lang] || t.labels.en;
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${t.icon}"/></svg>
        <span class="label"></span>
        <span class="track"></span>`;
      button.querySelector(".label").textContent = label;
      button.title = `${label} (⌃${t.key.toUpperCase()})`;
      button.setAttribute("role", "switch");
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-checked", String(shown[t.name]));
      button.addEventListener("click", (e) => {
        flip(t.name);
        // After a mouse click, give the keyboard back to the results.
        if (e.detail > 0) button.blur();
      });
      buttons[t.name] = button;
      root.append(button);
    }
    return { host, buttons };
  }

  // Also puts the toggles back if Google re-renders its header.
  function placeToggles() {
    if (!isAllTab()) {
      toggles?.host.remove();
      return;
    }
    const form = document.querySelector('form[role="search"]');
    if (!form) return;
    toggles ??= createToggles();
    if (form.nextElementSibling !== toggles.host) form.after(toggles.host);
    toggles.host.toggleAttribute("dark", isDarkPage());
  }

  if (isGoogle) {
    addHidingStyle();
    applyHiding();
    chrome.storage.local.get(TOGGLES.map((t) => t.store)).then((saved) => {
      for (const t of TOGGLES) setShown(t.name, saved[t.store] ?? t.initial);
    });
    chrome.storage.onChanged.addListener((changes) => {
      for (const t of TOGGLES) {
        if (changes[t.store]) setShown(t.name, changes[t.store].newValue ?? t.initial);
      }
    });
  }

  // ---------- collapsing sponsored results ----------

  // Uses Google's own "Hide sponsored results" button, so its "Show" button stays
  // there to open them again. Google forgets the choice on every page.
  const AD_BLOCK = "[data-c][data-e][data-s]:has(> [data-hb] > [role=button][aria-controls])";
  const AD_BUTTON = ":scope > [data-hb] > [role=button][aria-controls]";
  const adState = new WeakMap(); // block -> { clicks, closedChecks, done }
  let adTimer = 0;

  // Until they are collapsed, keep the blocks closed so the page doesn't jump.
  function addAdStyle() {
    const style = document.createElement("style");
    style.textContent = `
      html[data-arrow-search-ads="pending"] ${AD_BLOCK} {
        height: 56px !important; overflow: hidden !important; visibility: hidden !important;
      }
      html[data-arrow-search-ads="pending"] ${AD_BLOCK} > * { flex-shrink: 0 !important; }`;
    document.documentElement.append(style);
    document.documentElement.setAttribute("data-arrow-search-ads", "pending");
  }

  function collapseAds() {
    if (adTimer) return; // a click may still be taking effect; a second one would undo it
    let waiting = false;
    for (const block of document.querySelectorAll(AD_BLOCK)) {
      const state = adState.get(block) || { clicks: 0, closedChecks: 0, done: false };
      adState.set(block, state);
      if (state.done) continue; // collapsed once: from here on it's up to the user
      const button = block.querySelector(AD_BUTTON);
      if (!button.offsetHeight) continue;
      if (block.scrollHeight <= button.offsetHeight + 24) {
        // Google may replay clicks made before its code loaded, so check twice.
        state.closedChecks++;
        state.done = state.closedChecks >= 2;
      } else {
        state.closedChecks = 0;
        state.done = state.clicks >= 6; // give up and leave the ads as they are
        if (!state.done) {
          state.clicks++;
          button.click();
        }
      }
      waiting ||= !state.done;
    }
    if (waiting) {
      adTimer = setTimeout(() => {
        adTimer = 0;
        collapseAds();
      }, 600);
    } else if (document.documentElement.hasAttribute("data-arrow-search-ads")) {
      document.documentElement.removeAttribute("data-arrow-search-ads");
      refresh();
    }
  }

  if (isGoogle) addAdStyle();

  // ---------- start ----------

  // Registered at document_start so it runs before the site's own handlers.
  window.addEventListener("keydown", onKeyDown, true);

  function start() {
    ui = createUI();
    landLast = Date.now() - Number(sessionStorage.getItem(LAND_LAST_KEY)) < 15000;
    sessionStorage.removeItem(LAND_LAST_KEY);
    let timer = 0;
    const schedule = () => {
      if (!timer) timer = setTimeout(() => { timer = 0; refresh(); }, 120);
    };
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    new ResizeObserver(schedule).observe(document.body);
    window.addEventListener("resize", schedule);
    window.addEventListener("load", () => {
      refresh();
      landLast = false;
    });
    window.addEventListener("pointerdown", () => { landLast = false; }, true);
    window.addEventListener("wheel", () => { landLast = false; scrollGoal = null; }, { passive: true });
    // Keep the frame on its item when a strip inside the page scrolls.
    document.addEventListener("scroll", (e) => { if (e.target !== document) draw(); }, { capture: true, passive: true });
    document.addEventListener("scrollend", () => { scrollGoal = null; });
    window.addEventListener("pageshow", schedule);
    refresh();
    if (isGoogle) {
      collapseAds();
      window.addEventListener("load", collapseAds);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
