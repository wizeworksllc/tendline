/* global self, caches, fetch, Request, Response, URL */
// VISIT-06: the consultant app's service worker. It keeps the app's own code,
// fonts and brand files, and pages that hold no client details: /outbox (it
// reads the encrypted outbox on the phone), and the News list and the articles
// the person opened (CONTENT-05: the agency's own news and guides, so a
// consultant can read one with no signal). Pages with client details are never
// kept (hipaa-compliance.md). With no signal, any other page the phone can't
// load opens the outbox, where check-ins, check-outs and notes wait.
const CACHE = "tendline-field-v1";
const READING = "tendline-field-reading-v1";
const FALLBACK = "/outbox";
/** The News list and one article: /library and /library/<uuid>, with or without ?lang=. */
const ARTICLE = /^\/library(\/[0-9a-f-]{36})?\/?$/;
/** The most pages kept for reading; the oldest go first. */
const READING_MAX = 40;

async function keepReading(req, res) {
  const c = await caches.open(READING);
  await c.put(req, res);
  const keys = await c.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - READING_MAX)).map((k) => c.delete(k)));
}

/** Keep the outbox page and every script, style and font file it loads, so it opens with no signal. */
async function keepFallback() {
  const c = await caches.open(CACHE);
  const res = await fetch(new Request(FALLBACK, { cache: "reload" }));
  if (!res.ok) return;
  const html = await res.clone().text();
  await c.put(FALLBACK, res);
  const files = [...new Set([...html.matchAll(/["'(](\/_next\/static\/[^"'()\s]+)/g)].map((m) => m[1]))];
  await Promise.all(files.map((f) => c.add(f).catch(() => undefined)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(keepFallback().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== READING).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** The app's code and look: safe to keep, as none of it names a client. */
function isAsset(url) {
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/brand/") || url.pathname === "/manifest.webmanifest")
  ) || url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (req.mode === "navigate") {
    // Always the network first, so pages are never stale. The outbox page is refreshed on each visit,
    // and the News list and each article are kept as they were last read.
    const reading = url.origin === self.location.origin && ARTICLE.test(url.pathname);
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (url.pathname === FALLBACK && res.ok) void keepFallback();
          if (reading && res.ok && !res.redirected) void keepReading(req, res.clone());
          return res;
        })
        .catch(async () => (reading && (await caches.match(req, { cacheName: READING }))) || (await caches.match(FALLBACK)) || Response.error()),
    );
    return;
  }

  if (isAsset(url)) {
    // The network first as well, so a new release is picked up at once; the kept copy is for no signal.
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok || res.type === "opaque") {
            const copy = res.clone();
            void caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit ?? Response.error())),
    );
  }
});
