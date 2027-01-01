/* study.js: user ke apne notes repo (bio-hub, chemistry-hub-, mathe-hub, bhoogol-hub, Reasoning-hub, Rajneeti-hub) app ke andar. File list GitHub se aati hai,
   isliye repo mein naya chapter daalte hi yahan dikhta hai. Ek baar khula chapter bina net ke bhi khulta hai. */
(function (root) {
  "use strict";
  const HUBS = [{ id: "bio-hub", name: "🧬 Biology" }, { id: "chemistry-hub-", name: "⚗️ Chemistry" }, { id: "mathe-hub", name: "📐 Maths" }, { id: "bhoogol-hub", name: "🗺️ Bhoogol", extra: true }, { id: "Reasoning-hub", name: "🧩 Reasoning" }, { id: "Rajneeti-hub", name: "🏛️ Rajneeti" }];
  const OWNER = "bgmi39310-bot", CACHE = "mm-study";
  const listUrl = (r, dir) => "https://api.github.com/repos/" + OWNER + "/" + r + "/contents/" + (dir || "");
  const fileUrl = (r, f) => "https://raw.githubusercontent.com/" + OWNER + "/" + r + "/main/" + f.split("/").map(encodeURIComponent).join("/");

  // pehle net se taaza, na mile to phone mein rakha
  async function get(url, blob) {
    let c = null; try { c = await caches.open(CACHE); } catch (e) { /* cache nahi */ }
    try { const r = await fetch(url, { cache: "no-cache" }); if (r.ok) { if (c) c.put(url, r.clone()).catch(() => {}); return await (blob ? r.blob() : r.text()); } } catch (e) { /* net nahi */ }
    const hit = c && await c.match(url); if (hit) return blob ? hit.blob() : hit.text();
    throw new Error("Internet chahiye: ye abhi phone mein nahi hai.");
  }
  // hub ke index.html se chapter ke Hindi naam (bio: JS list, chemistry: card)
  function titles(html) {
    const t = {}; let m;
    const js = /en:\s*"([^"]*)",\s*hi:\s*"([^"]*)",\s*file:\s*"([^"]+)"/g;
    while ((m = js.exec(html))) t[m[3]] = m[2] + " (" + m[1] + ")";
    const card = /<a\s+href="([^"]+\.html)"[^>]*>(?:(?!<\/a>)[\s\S])*?<h[23][^>]*>([\s\S]*?)<\/h[23]>/g;
    while ((m = card.exec(html))) t[m[1]] = m[2].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
    // maths: <a href><b>अध्याय 1</b><span>नाम</span></a>; एक file दो जगह हो तो अध्याय वाला नाम रहे
    const plain = /<a\s[^>]*href="([^"]+\.html)"[^>]*>\s*<b>([^<]*)<\/b>\s*<span>([^<]*)<\/span>/g;
    while ((m = plain.exec(html))) t[m[1]] = m[2].trim() + " · " + m[3].trim();
    // bhoogol: card ke andar naam upar aur "kholein" link neeche
    for (const part of html.split(/class="ch-card/).slice(1)) {
      const h = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/.exec(part), l = /href="([^"]+\.html)"/.exec(part);
      if (h && l && !t[l[1]]) t[l[1]] = h[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
    }
    return t;
  }
  const nice = f => f.replace(/\.html$/i, "").replace(/-2d$/i, "").replace(/[-_]+/g, " ");
  // maps/ aur pdfs/ ki files ke padhne layak naam; "(1)" wali dohri copy chhodo
  const pretty = f => f.replace(/\.[a-z0-9]+$/i, "").replace(/-\d+x\d+/, "").replace(/ \(\d+\)|_copy|-LotusArise/g, "").replace(/[-_ ]+/g, " ").trim();
  function files(names, re) {
    const all = new Set(names);
    return names.filter(n => re.test(n) && !(/ \(\d+\)\./.test(n) && all.has(n.replace(/ \(\d+\)\./, ".")))).map(n => ({ f: n, n: pretty(n) })).sort((a, b) => a.n.localeCompare(b.n));
  }
  async function folder(repo, dir, re) { return files(JSON.parse(await get(listUrl(repo, dir))).map(x => x.name), re).map(x => ({ f: dir + "/" + x.f, n: x.n })); }
  async function list(repo) {
    const files = JSON.parse(await get(listUrl(repo))).map(x => x.name).filter(n => /\.html$/i.test(n) && n !== "index.html");
    let t = {}; try { t = titles(await get(fileUrl(repo, "index.html"))); } catch (e) { /* naam file se */ }
    return files.map(f => ({ f, n: t[f] || nice(f) })).sort((a, b) => a.n.localeCompare(b.n, "hi", { numeric: true }));
  }
  // page ke link app ke andar hi khulen; AI se bane page mein bacha ```html nishaan hatao
  const HOOK = "<script>document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href');" +
    "if(h.charAt(0)==='#'){e.preventDefault();var t=document.getElementById(h.slice(1));if(t)t.scrollIntoView();}" +
    "else if(!/^[a-z]+:/i.test(h)){e.preventDefault();parent.postMessage({mmStudy:h},'*');}},true)<\/script>";
  // base: page ke andar ke maps/... jaise raaste usi repo se khulen
  const clean = (html, base) => { let s = html.replace(/^\s*```[a-z]*\s*/i, "").replace(/\s*```\s*$/, ""); if (base) { const tag = '<base href="' + base + '">'; s = /<head[^>]*>/i.test(s) ? s.replace(/<head[^>]*>/i, m => m + tag) : tag + s; } return s + HOOK; };
  // PDF phone ke browser / PDF app mein khulti hai
  function external(url) { const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }

  // ---- map: topic se sahi map (file ke naam mein rajya aur prakaar likha hai; AI nahi lagta)
  const STATES = [["Arunachal Pradesh", "अरुणाचल प्रदेश"], ["Assam", "असम"], ["Bihar", "बिहार"], ["Chhattisgarh", "छत्तीसगढ़"], ["Goa", "गोवा"], ["Gujarat", "गुजरात"], ["Haryana", "हरियाणा"], ["Himachal Pradesh", "हिमाचल प्रदेश"], ["Jammu and Kashmir", "जम्मू और कश्मीर"], ["Jharkhand", "झारखंड"], ["Karnataka", "कर्नाटक"], ["Kerala", "केरल"], ["Ladakh", "लद्दाख"], ["Lakshadweep", "लक्षद्वीप"], ["Madhya Pradesh", "मध्य प्रदेश"], ["Maharashtra", "महाराष्ट्र"], ["Manipur", "मणिपुर"], ["Meghalaya", "मेघालय"], ["Mizoram", "मिज़ोरम"], ["Nagaland", "नागालैंड"], ["Odisha", "ओडिशा"], ["Punjab", "पंजाब"], ["Rajasthan", "राजस्थान"], ["Sikkim", "सिक्किम"], ["Tamil Nadu", "तमिलनाडु"], ["Telangana", "तेलंगाना"], ["Tripura", "त्रिपुरा"], ["Uttar Pradesh", "उत्तर प्रदेश"], ["Uttarakhand", "उत्तराखंड"], ["West Bengal", "पश्चिम बंगाल"], ["India", "भारत"]];
  // [hindi naam, file ke naam mein, topic/khoj mein]
  const TYPES = [
    ["नदी मानचित्र", /river/i, /river|nadi|नदी|नदि|अपवाह/i],
    ["भौतिक मानचित्र (पर्वत, पठार)", /physical|relief/i, /physical|relief|mountain|plateau|parvat|pathar|भौतिक|पर्वत|पठार|पहाड़|उच्चावच/i],
    ["राष्ट्रीय उद्यान व अभयारण्य", /national ?parks|wildlife|ramsar/i, /national ?park|wildlife|sanctuar|tiger|ramsar|biosphere|उद्यान|अभयारण्य|रामसर|बाघ|वन्य ?जीव/i],
    ["हिमनद (ग्लेशियर) मानचित्र", /glac/i, /glaci|हिमनद|ग्लेशियर|हिमानी/i],
    ["दर्रे", /passes/i, /\bpass(es)?\b|दर्रे|दर्रा|दर्रों/i],
    ["तटीय मैदान", /coastal/i, /coast|तटीय|तटरेखा|समुद्र ?तट/i],
    ["खाली / रूपरेखा मानचित्र", /blank|outline/i, /blank|outline|रूपरेखा|खाली/i],
    ["राज्य व राजधानी", /states uts|tropic/i, /political|राजनीतिक|राजधानी|कर्क रेखा|tropic of cancer/i]
  ];
  // in topic ka map repo mein nahi: galat map dikhane se achha kuch na dikhao
  const NOMAP = /soil|mitti|मिट्ट|मृदा|mineral|खनिज|climate|monsoon|जलवायु|मानसून|agri|कृषि|फसल|transport|परिवहन|रेलवे|बंदरगाह|\bports?\b|census|जनगणना|industr|उद्योग|vishwa|world|विश्व/i;
  const plain = f => String(f).replace(/^maps\//, "").replace(/[-_]+/g, " ");
  const stateOf = text => STATES.find(([en, hi]) => new RegExp("\\b" + en.replace(/ /g, "[ -]?") + "\\b", "i").test(text) || text.includes(hi) || (en === "Jammu and Kashmir" && /जम्मू|कश्मीर|kashmir/i.test(text)));
  const typesOf = text => TYPES.filter(t => t[2].test(text));
  function mapHindi(f) {
    const n = plain(f), st = stateOf(n), ty = TYPES.find(t => t[1].test(n));
    return st && ty ? st[1] + " — " + (/relief/i.test(n) ? "उच्चावच (ऊँचाई) मानचित्र" : ty[0]) + (/blank|outline/i.test(n) && !/blank|outline/i.test(ty[1].source) ? " · खाली" : "") : pretty(String(f).replace(/^maps\//, ""));
  }
  // jawab: [file...]; [] = is topic ka map nahi; null = topic mein na rajya na prakaar
  function matchMaps(topic, names) {
    const text = String(topic), st = stateOf(text), ty = typesOf(text);
    if (!ty.length && NOMAP.test(text)) return [];
    if (!ty.length && (!st || st[0] === "India")) return null;
    const want = st ? st[0] : "India";
    return names.filter(f => { const n = plain(f), s = stateOf(n); return s && s[0] === want && (!ty.length || ty.some(t => t[1].test(n))) && (!/blank/i.test(n) || /blank|outline|खाली|रूपरेखा/i.test(text)); });
  }
  const wantsMap = (subject, topic) => /gk|gs|ga\b|general|bhugol|geograph|भूगोल|सामान्य/i.test(subject + " " + topic) && !NOMAP.test(topic.replace(/bhugol|भूगोल/gi, "")) && (!!stateOf(topic) || !!typesOf(topic).length || /bhugol|geograph|भूगोल/i.test(topic));

  // ---- map ki hindi jaankari: Gemini tasveer padhta hai, Tavily se jaanch, phone mein save
  const HKEY = "mm-map-hi";
  const saved = () => { try { return JSON.parse(localStorage.getItem(HKEY) || "{}"); } catch (e) { return {}; } };
  const json = (raw, o, c) => { try { return JSON.parse(String(raw).slice(String(raw).indexOf(o), String(raw).lastIndexOf(c) + 1)); } catch (e) { return null; } };
  const MSYS = "Tum bhoogol ke shikshak ho. Diye gaye map (English naam) ko padhkar pariksha ke liye Hindi (Devanagari) mein jaankari do. Sirf wahi naam likho jo map par saaf padh sako; andaaza mat lagao. Naam Hindi mein, bracket mein English. Sirf JSON: {\"points\":[\"ek point\"]} (6 se 12 chhote point).";
  const JSYS = "Tum tathya-jaanchne wale ho. Har point ko sirf diye gaye web results se jaancho. Sirf JSON array: [{\"n\":0,\"a\":\"ok\" ya \"galat\" ya \"na\",\"fix\":\"galat ho to sahi baat Hindi mein\"}]. 'galat' sirf tab jab results saaf virodh karein.";
  function toJpeg(src) {
    return new Promise((ok, no) => { const i = new Image(); i.onload = () => { const k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL("image/jpeg", 0.85)); }; i.onerror = () => no(new Error("Map padha nahi gaya.")); i.src = src; });
  }
  async function explain(file, src) {
    const notes = root.mmNotes; if (!notes || !notes.askImages) throw new Error("AI yahan uplabdh nahi.");
    const en = pretty(file.replace(/^maps\//, ""));
    const got = json(await notes.askImages(MSYS, "Map: " + en, [await toJpeg(src)]), "{", "}");
    const pts = (got && Array.isArray(got.points) ? got.points : []).map(x => String(x).slice(0, 300)).filter(Boolean).slice(0, 12);
    if (!pts.length) throw new Error("AI se jaankari nahi aayi. Dobara dabao.");
    let checked = false; const out = pts.map(t => ({ t, a: "na", fix: "" }));
    try {
      if (typeof tavilyResults === "function" && typeof ask === "function") {
        const res = await tavilyResults(en + " India geography facts", 6);
        if (res.length) {
          const v = json(await ask(JSYS, "Points:\n" + pts.map((t, i) => i + ". " + t).join("\n") + "\n\nWeb results:\n" + res.map(r => r.title + "\n" + String(r.text).slice(0, 700)).join("\n\n"), true), "[", "]");
          if (Array.isArray(v)) { checked = true; for (const x of v) if (x && out[x.n]) { out[x.n].a = x.a === "ok" || x.a === "galat" ? x.a : "na"; out[x.n].fix = String(x.fix || "").slice(0, 300); } }
        }
      }
    } catch (e) { /* jaanch na ho to saaf likha jayega */ }
    const rec = { points: out, checked };
    try { const all = saved(); delete all[file]; all[file] = rec; const k = Object.keys(all); while (k.length > 80) delete all[k.shift()]; localStorage.setItem(HKEY, JSON.stringify(all)); } catch (e) { /* jagah nahi */ }
    return rec;
  }
  function showInfo(panel, rec) {
    const line = (text, css) => { const d = document.createElement("div"); d.textContent = text; d.style.cssText = "margin:8px 0;line-height:1.6;" + (css || ""); return d; };
    panel.replaceChildren(line(rec.checked ? "✅ web se pushti · ❌ galat · ❓ web par nahi mila" : "⚠️ Web jaanch nahi ho payi: ye sirf AI ne map padhkar likha hai.", "color:#facc15;font-size:13px"),
      ...rec.points.map(p => line((rec.checked ? (p.a === "ok" ? "✅ " : p.a === "galat" ? "❌ " : "❓ ") : "• ") + p.t + (p.a === "galat" && p.fix ? "\n→ सही: " + p.fix : ""), "white-space:pre-wrap")),
      line("AI map ke chhote akshar galat padh sakta hai; zaroori baat kitab se milaa lo.", "font-size:12px;opacity:.7"));
  }

  let view = null;
  function close() { if (!view) return; if (view.blob) URL.revokeObjectURL(view.blob); removeEventListener("message", view.msg); removeEventListener("popstate", view.pop); view.el.remove(); view = null; }
  function back() { if (history.state && history.state.mmStudy) history.back(); else close(); }
  async function open(repo, file, name) {
    close();
    const isMap = /\.(webp|png|jpe?g)$/i.test(file);
    const el = document.createElement("div"), bar = document.createElement("div"), x = document.createElement("button"), title = document.createElement("b"), fr = document.createElement(isMap ? "div" : "iframe");
    el.style.cssText = "position:fixed;inset:0;z-index:100000;background:#0f172a;color:#fff;display:flex;flex-direction:column";
    bar.style.cssText = "display:flex;gap:10px;align-items:center;padding:calc(8px + env(safe-area-inset-top)) 12px 8px";
    x.textContent = "← Wapas"; x.style.cssText = "flex:none;width:auto;margin:0;padding:8px 14px;border:0;border-radius:10px;background:#334155;color:#fff;font:inherit"; x.onclick = back;
    title.textContent = name; fr.title = name; if (!isMap) fr.setAttribute("sandbox", "allow-scripts");     // page app ka data nahi padh sakta
    fr.style.cssText = "flex:1;border:0;width:100%;min-height:0" + (isMap ? ";overflow:auto" : "");
    bar.append(x, title); el.append(bar, fr); document.body.appendChild(el);
    const load = async f => { try { fr.srcdoc = clean(await get(fileUrl(repo, f)), fileUrl(repo, "")); } catch (e) { fr.srcdoc = "<p style='font:16px system-ui;color:#fff;padding:20px'>" + e.message + "</p>"; } };
    const msg = e => { if (e.source !== fr.contentWindow || !e.data || typeof e.data.mmStudy !== "string") return; const f = e.data.mmStudy.replace(/^\.\//, "").split(/[#?]/)[0]; let d = f; try { d = decodeURIComponent(f); } catch (x) { /* waise hi */ } if (/^pdfs\/[^/\\]+\.pdf$/i.test(d)) external(fileUrl(repo, d)); else if (/^maps\/[^/\\]+\.(webp|png|jpe?g)$/i.test(d)) open(repo, d, mapHindi(d)); else if (d === "index.html") back(); else if (/^[^/\\]+\.html$/i.test(d)) load(d); };
    view = { el, msg, pop: close }; const mine = view; addEventListener("message", msg);
    try { if (!(history.state && history.state.mmStudy)) history.pushState({ mmStudy: 1 }, ""); addEventListener("popstate", close); } catch (e) { /* back button bas nahi chalega */ }
    if (!isMap) return load(file);
    title.textContent = name;
    try {
      const blob = URL.createObjectURL(await get(fileUrl(repo, file), true)); if (view !== mine) return URL.revokeObjectURL(blob);
      mine.blob = blob; title.textContent = mapHindi(file);
      const info = document.createElement("div"), go = document.createElement("button"); info.style.cssText = "padding:4px 14px 30px";
      go.textContent = "📖 हिंदी में समझाओ"; go.style.cssText = "display:block;width:calc(100% - 28px);margin:12px 14px;padding:11px;border:0;border-radius:12px;background:#0284c7;color:#fff;font:inherit;position:sticky;left:14px";
      go.onclick = async () => { go.disabled = true; go.textContent = "⏳ Map padh raha hoon…"; try { showInfo(info, await explain(file, blob)); go.textContent = "🔁 Dobara banao"; } catch (e) { info.textContent = "⚠️ " + e.message; go.textContent = "📖 हिंदी में समझाओ"; } go.disabled = false; };
      const old = saved()[file]; if (old) { showInfo(info, old); go.textContent = "🔁 Dobara banao"; }
      const im = document.createElement("img"); im.src = blob; im.alt = name; im.style.cssText = "display:block;width:100%;background:#fff";
      im.onclick = () => { im.style.width = im.style.width === "100%" ? "320%" : "100%"; };
      fr.append(im, go, info);
    } catch (e) { fr.textContent = e.message; }
  }

  // Mera Din ke task se: topic ke map ki suchi (ek hi ho to seedha map)
  async function openFor(topic) {
    let names = [], err = "";
    try { names = (await folder("bhoogol-hub", "maps", /\.(webp|png|jpe?g)$/i)).map(x => x.f); } catch (e) { err = e.message; }
    let hit = matchMaps(topic, names);
    if (hit === null) hit = names.filter(f => /(^| )India (Physical Map|River Map|Glacier Map|Coastal|Map Free)|mountain passes/i.test(plain(f)) && !/blank/i.test(f));
    if (hit.length === 1) return open("bhoogol-hub", hit[0], mapHindi(hit[0]));
    close();
    const el = document.createElement("div"); el.style.cssText = "position:fixed;inset:0;z-index:100000;background:#0f172a;color:#fff;overflow:auto;padding:calc(12px + env(safe-area-inset-top)) 14px 30px";
    const add = (text, fn) => { const b = document.createElement("button"); b.textContent = text; b.style.cssText = "display:block;width:100%;margin:8px 0;padding:11px;border:0;border-radius:12px;background:#334155;color:#fff;font:inherit;text-align:left"; b.onclick = fn; el.appendChild(b); };
    add("← Wapas", close);
    const head = document.createElement("p"); head.textContent = err || (hit.length ? "🗺️ " + topic : "Is topic ka map repo mein nahi hai."); el.appendChild(head);
    for (const f of hit) add(mapHindi(f), () => open("bhoogol-hub", f, mapHindi(f)));
    document.body.appendChild(el); view = { el, msg: () => {}, pop: close };
  }

  const state = { open: false, hub: 0, kind: "ch", find: "", lists: {} };
  const KINDS = [["ch", "📖 Chapter"], ["map", "🗺️ Maps"], ["pdf", "📄 PDF"]];
  function box(h, btn) {
    const d = h("details", { class: "js-card" }, h("summary", { text: "📚 Mere notes (Biology · Chemistry · Bhoogol)" }));
    const tabs = h("div", { class: "js-bar" }), kinds = h("div", { class: "js-bar" }), out = h("div", {});
    const find = h("input", { type: "search", placeholder: "Dhundho (jaise बिहार की नदियाँ, heart)…", "aria-label": "Chapter dhundho", style: "width:100%;padding:9px;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--bg,#fff);color:inherit;font:inherit" });
    find.value = state.find;
    const rows = () => {
      const hub = HUBS[state.hub], kind = hub.extra ? state.kind : "ch", l = state.lists[hub.id + kind] || [], q = state.find.trim().toLowerCase();
      let some = l.filter(c => (c.n + " " + c.f).toLowerCase().includes(q));
      if (kind === "map" && q) { const m = matchMaps(state.find, l.map(c => c.f)); if (m !== null) some = l.filter(c => m.includes(c.f)); }
      out.replaceChildren(...(some.length ? some.map(c => btn(c.n, "ghost", () => kind === "pdf" ? external(fileUrl(hub.id, c.f)) : open(hub.id, c.f, c.n), { style: "display:block;width:100%;text-align:left;margin-top:6px" })) : [h("p", { class: "hint", text: "Kuch nahi mila." })]));
    };
    const show = async () => {
      const i = state.hub, hub = HUBS[i], kind = hub.extra ? state.kind : "ch", key = hub.id + kind, same = () => state.hub === i && (!hub.extra || state.kind === kind);
      kinds.replaceChildren(...(hub.extra ? KINDS.map(([k, n]) => btn(n, k === kind ? "main" : "ghost", () => { state.kind = k; show(); })) : []));
      tabs.replaceChildren(...HUBS.map((x, k) => btn(x.name, k === i ? "main" : "ghost", () => { state.hub = k; show(); })));
      if (!state.lists[key]) {
        out.replaceChildren(h("p", { class: "hint", text: "⏳ La raha hoon…" }));
        try { state.lists[key] = await (kind === "map" ? folder(hub.id, "maps", /\.(webp|png|jpe?g)$/i).then(l => l.map(c => ({ f: c.f, n: mapHindi(c.f) }))) : kind === "pdf" ? folder(hub.id, "pdfs", /\.pdf$/i) : list(hub.id)); } catch (e) { if (same()) out.replaceChildren(h("p", { class: "hint", text: "⚠️ " + e.message })); return; }
      }
      if (same()) rows();
    };
    find.oninput = () => { state.find = find.value; rows(); };
    d.append(tabs, kinds, find, out);
    d.addEventListener("toggle", () => { state.open = d.open; if (d.open) show(); });
    if (state.open) d.open = true;
    return d;
  }
  root.mmStudy = { box, open, titles, clean, nice, files, mapHindi, matchMaps, wantsMap, openFor };
})(typeof window !== "undefined" ? window : globalThis);
