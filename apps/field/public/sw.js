/* global self, caches, fetch, Request, Response, URL */
// VISIT-06: the consultant app's service worker. It keeps the app's own code,
// fonts and brand files, and one page: /outbox, whose HTML holds no client
// details (it reads the encrypted outbox on the phone). Pages with client
// details are never kept (hipaa-compliance.md). With no signal, any page the
// phone can't load opens the outbox, where check-ins, check-outs and notes wait.
const CACHE = "tendline-field-v1";
const FALLBACK = "/outbox";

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
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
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
    // Always the network first, so pages are never stale. The outbox page is refreshed on each visit.
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (url.pathname === FALLBACK && res.ok) void keepFallback();
          return res;
        })
        .catch(() => caches.match(FALLBACK).then((hit) => hit ?? Response.error())),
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
