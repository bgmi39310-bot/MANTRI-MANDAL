// sw.js: app ki files phone mein rakhta hai taaki net na ho tab bhi khule.
// Naya version dena ho to neeche VERSION badlo, warna purana app dikhta rahega.
const VERSION = "mm-v66";
const SHELL = [
  "./", "index.html", "mantri.css", "jawab.css", "manifest.json",
  "mlog.js", "m-github.js", "m-ai.js", "m-chat.js", "m-build.js", "m-ghui.js", "m-sync.js", "app.js",
  "jawab.js", "jawab-din.js", "figlib.js", "indiageo.js", "indiamap.js", "geom.js", "diagram.js", "notes.js", "chapter.js", "bank.js", "figures.js", "chaprules.js", "practice.js", "study.js", "notes.html", "jawab-tools.js", "jawab-ui.js", "pwa.js", "overlay.html",
  "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"
];
const OFFLINE = `<!doctype html><html lang="hi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title>
<body style="font:16px system-ui;margin:0;display:grid;place-items:center;min-height:100vh;background:#0d0f24;color:#eceeff;text-align:center;padding:24px">
<div><div style="font-size:48px">📴</div><h2>Internet nahi hai</h2><p>App ki files abhi phone mein nahi mili. Ek baar internet chalakar app kholo, phir ye bina net ke bhi khulegi.</p>
<button onclick="location.reload()" style="padding:12px 20px;border:0;border-radius:12px;background:#7a5cf0;color:#fff;font-size:16px">Dobara koshish</button></div></body></html>`;

self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await Promise.all(SHELL.map(u => c.add(new Request(u, { cache: "reload" })).catch(() => {})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== "mm-study") await caches.delete(k);   // mm-study: padhe hue notes
    await self.clients.claim();
  })());
});
self.addEventListener("message", e => { if (e.data === "skip") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  // Sirf apni site ki GET files. API, GitHub, Supabase, AI ke calls kabhi cache nahi hote.
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/api/") || url.pathname.includes("/projects/")) return;
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const c = await caches.open(VERSION);
        const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()).catch(() => {}); return r; });
        // net dheema ho to 2.5 second baad phone mein rakha page (app jaldi khule)
        const slow = new Promise(ok => setTimeout(async () => ok(await c.match(req, { ignoreSearch: true })), 2500));
        return (await Promise.race([net, slow])) || await net;
      } catch (err) {
        const c = await caches.open(VERSION);
        return (await c.match(req, { ignoreSearch: true })) || (await c.match("index.html")) || new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 });
      }
    })());
    return;
  }
  // Pehle net se taaza file (HTML aur JS ka jod na bigde), net dheema/band ho to 2.5 second baad phone mein rakhi file
  e.respondWith((async () => {
    const c = await caches.open(VERSION), hit = await c.match(req);
    const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()).catch(() => {}); return r; }).catch(() => null);
    if (!hit) return (await net) || new Response("", { status: 504 });
    const r = await Promise.race([net, new Promise(ok => setTimeout(() => ok(null), 2500))]);
    return r || hit;
  })());
});
