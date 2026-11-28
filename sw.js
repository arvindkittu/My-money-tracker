const C = "my-money-v27";
const CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
const F = ["./", "./index.html", "./app.js", "./manifest.webmanifest", "./icon.svg"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(async c => { await c.addAll(F.map(f => new Request(f, { cache: "reload" }))); try { await c.put(CDN, await fetch(CDN, { mode: "no-cors" })); } catch (_) {} })); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))));
  self.clients.claim();
});
// Checks the network for the app files and saves them. Open pages are told only when a saved copy existed and has changed,
// so a first visit never shows the update bar.
async function refreshApp() {
  const c = await caches.open(C);
  const got = await Promise.all(F.map(async f => {
    try { const res = await fetch(f, { cache: "no-store" }); return res.ok ? { f, res } : null; } catch (_) { return null; }
  }));
  if (got.some(x => !x)) return; // offline, or one file failed: keep what is saved
  let changed = false;
  for (const { f, res } of got) {
    const old = await c.match(f, { ignoreSearch: true });
    if (old && (await old.text()) !== (await res.clone().text())) changed = true;
  }
  for (const { f, res } of got) await c.put(f, res);
  if (changed) (await self.clients.matchAll({ type: "window" })).forEach(w => w.postMessage({ type: "updated" }));
}
// Instant start: the saved app opens at once, and the network is checked in the background
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  if (u.hostname === "cdn.jsdelivr.net") { // pinned library: cache-first so the app starts offline
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); return res; })));
    return;
  }
  if (u.origin !== location.origin) return;
  if (r.mode === "navigate") e.waitUntil(refreshApp()); // once per page open
  e.respondWith((async () => {
    const c = await caches.open(C);
    const saved = (await c.match(r, { ignoreSearch: true })) || (r.mode === "navigate" ? await c.match("./index.html") : null);
    if (saved) return saved;
    const res = await fetch(r, { cache: "no-store" }); // first visit: nothing saved yet
    if (res.ok) c.put(r, res.clone());
    return res;
  })());
});