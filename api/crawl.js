// Vercel function: kisi site ka homepage kholkar uske andar ke pages (links) dhoondhta hai
const dns = require("dns").promises;
const net = require("net");

const ASSET = /\.(css|js|mjs|map|png|jpe?g|gif|svg|ico|webp|avif|pdf|zip|json|xml|txt|woff2?|ttf|mp4|mp3)(\?|$)/i;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
  }
  const l = ip.toLowerCase();
  return l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80") || l.startsWith("::ffff:");
}
async function safeUrl(u) {
  const url = new URL(u);
  if (!/^https?:$/.test(url.protocol)) throw new Error("Sirf http/https link chalta hai");
  if (process.env.CRAWL_ALLOW_PRIVATE === "1") return url;
  if (url.hostname === "localhost" || net.isIP(url.hostname) && isPrivateIp(url.hostname)) throw new Error("Ye address allowed nahi");
  const addrs = await dns.lookup(url.hostname, { all: true });
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) throw new Error("Ye address allowed nahi");
  return url;
}
async function getText(u, hops = 0) {
  const url = await safeUrl(u);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(url, { redirect: "manual", signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; MantriBot/1.0)", Accept: "text/html,application/xml,*/*" } });
    if (r.status >= 300 && r.status < 400 && r.headers.get("location") && hops < 3) {
      return getText(new URL(r.headers.get("location"), url).href, hops + 1);
    }
    if (!r.ok) return { ok: false, status: r.status, url: url.href, text: "" };
    return { ok: true, url: url.href, text: (await r.text()).slice(0, 600000) };
  } finally { clearTimeout(t); }
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST use karein" });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  let start;
  try { start = await safeUrl(String((body || {}).url || "")); } catch (e) { return res.status(400).json({ error: e.message || "Link sahi nahi hai" }); }
  try {
    const home = await getText(start.href);
    if (!home.ok) return res.status(502).json({ error: "Site khuli nahi (status " + home.status + ")" });
    const base = new URL(home.url);
    const host = base.hostname.replace(/^www\./, "");
    const found = new Map();
    const add = (raw, weight) => {
      try {
        if (!raw || /^(mailto:|tel:|javascript:|#|data:)/i.test(raw)) return;
        const u = new URL(raw, base);
        u.hash = "";
        if (u.hostname.replace(/^www\./, "") !== host || ASSET.test(u.pathname)) return;
        let k = u.origin + u.pathname.replace(/\/+$/, "") + u.search;
        if (k === base.origin || k === base.origin + base.pathname.replace(/\/+$/, "")) return;
        if (!found.has(k)) found.set(k, weight);
      } catch (e) {}
    };
    const html = home.text;
    for (const m of html.matchAll(/\b(?:href|data-href|data-url)\s*=\s*["']([^"']+)["']/gi)) add(m[1], 1);
    for (const m of html.matchAll(/location(?:\.href)?\s*=\s*["']([^"']+)["']/gi)) add(m[1], 1);
    // JS ke andar likhe raste (SPA): "/about", "shop.html" jaise
    for (const m of html.matchAll(/["'`]((?:\/[a-z0-9][a-z0-9_\-]*)+(?:\.html)?|[a-z0-9_\-]+\.html)["'`]/gi)) add(m[1], 3);
    // Sitemap
    try {
      const sm = await getText(base.origin + "/sitemap.xml");
      if (sm.ok) for (const m of sm.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) add(m[1], 2);
    } catch (e) {}
    const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "";
    const pages = [...found.entries()].sort((a, b) => a[1] - b[1] || a[0].length - b[0].length).map(x => x[0]).slice(0, 8);
    res.status(200).json({ home: base.href, title: title.trim().slice(0, 100), pages });
  } catch (e) {
    res.status(502).json({ error: "Site padh nahi payi: " + (e.name === "AbortError" ? "der ho gayi" : e.message) });
  }
};
