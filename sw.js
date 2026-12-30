// Offline support.
// App files: served from cache straight away, refreshed in the background
// (so an edit shows up on the next visit). VERSION follows the files' contents.
// Map tiles: cached as you view them, capped, never bulk-downloaded
// (per the OpenStreetMap tile usage policy).

// gen:start (written by scripts/gen.mjs: run `npm run gen`)
const PREFIX = "workers-history-london";
const VERSION = "4882962bd4c1";
const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./accent.css",
  "./app.js",
  "./lib/hours.js",
  "./lib/schedule.js",
  "./lib/report.js",
  "./content/config.js",
  "./content/tour.js",
  "./content/photos.js",
  "./vendor/leaflet.js",
  "./vendor/leaflet.css",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./images/hero.avif",
  "./images/docklands.avif",
  "./images/gladstone.avif",
  "./images/match-works.avif",
  "./images/match-works--mat-plaque.avif",
  "./images/lunch.avif",
  "./images/cable-street.avif",
  "./images/freedom.avif",
  "./images/clerkenwell-green.avif",
  "./images/marx-library.avif"
];
// gen:end
const APP_CACHE = `${PREFIX}-app-${VERSION}`;
const TILE_CACHE = `${PREFIX}-tiles`;
const TILE_LIMIT = 600;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(APP_CACHE).then((c) => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(`${PREFIX}-app-`) && k !== APP_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.hostname === "tile.openstreetmap.org") {
    event.respondWith(tile(req));
    return;
  }
  if (url.origin === self.location.origin) {
    // The static stop pages (/stop/<id>/) are for search visitors: always fetch those fresh and never
    // let them overwrite the cached app shell. Only the app's own entry point maps to index.html.
    const isShell = url.pathname === "/" || url.pathname === "/index.html";
    if (req.mode === "navigate" && !isShell) {
      event.respondWith(fetch(req).catch(async () => (await caches.match("./index.html")) || new Response("Offline", { status: 503 })));
      return;
    }
    event.respondWith(staleWhileRevalidate(req));
  }
});

async function staleWhileRevalidate(req) {
  const cache = await caches.open(APP_CACHE);
  const key = req.mode === "navigate" ? "./index.html" : req;
  const cached = await cache.match(key, { ignoreSearch: true });
  const network = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(key, res.clone());
      return res;
    })
    .catch(() => null);
  return cached || (await network) || new Response("Offline", { status: 503 });
}

async function tile(req) {
  const cache = await caches.open(TILE_CACHE);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res.ok || res.type === "opaque") {
      await cache.put(req, res.clone());
      trim(cache);
    }
    return res;
  } catch {
    return new Response("", { status: 504 });
  }
}

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - TILE_LIMIT; i++) await cache.delete(keys[i]);
}
