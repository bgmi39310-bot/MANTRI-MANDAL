/* chapter.js: ek lesson se POORA CHAPTER banata hai.
   1) AI chapter ka outline (subtopic) banata hai  2) 3-3 subtopic ke poore notes (points, table, diagram, trick, solved example)
   3) Maths ke solved example ki ganit hamara code khud hal karke milata hai (AI par bharosa nahi)
   4) Aankde/tareekh wale naye tathya Tavily se jaanche jaate hain. Sab DRAFT banta hai, save tum karte ho.
   window.mmChapter = { calc, checkEg, checkGeo, parseOutline, parseVerdicts, verifyExamples, pickFacts, applyVerdicts, build } */
(function (root) {
  "use strict";
  const N = () => root.mmNotes;
  const norm = v => String(v == null ? "" : v).replace(/\s+/g, " ").trim();

  // ---------- chhota surakshit calculator (eval nahi): + - * / ^ ( ) sqrt() pi, % = /100
  function calc(src) {
    const s = String(src || "").replace(/[×x]/g, "*").replace(/÷/g, "/").replace(/√/g, "sqrt").replace(/²/g, "^2").replace(/³/g, "^3").replace(/π/g, "pi").replace(/,/g, "").replace(/\s+/g, "");
    if (!s || s.length > 160 || /[^0-9a-z+\-*/^().%]/.test(s)) return NaN;
    let i = 0;
    const peek = () => s[i];
    function num() {
      if (s.startsWith("pi", i)) { i += 2; return Math.PI; }
      if (s.startsWith("sqrt", i)) { i += 4; let v; if (peek() === "(") { i++; v = expr(); if (peek() !== ")") throw 0; i++; } else v = num(); if (v < 0) throw 0; return Math.sqrt(v); }   // √144 ya sqrt(144)
      if (peek() === "(") { i++; const v = expr(); if (peek() !== ")") throw 0; i++; return v; }
      const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]);
    }
    function unary() { if (peek() === "-") { i++; return -unary(); } if (peek() === "+") { i++; return unary(); } return pow(); }
    function pow() { let b = num(); while (peek() === "%") { i++; b /= 100; } if (peek() === "^") { i++; const e = unary(); b = Math.pow(b, e); if (!isFinite(b)) throw 0; } return b; }
    function term() { let v = unary(); while (peek() === "*" || peek() === "/") { const o = s[i++], r = unary(); if (o === "/" && r === 0) throw 0; v = o === "*" ? v * r : v / r; } return v; }
    function expr() { let v = term(); while (peek() === "+" || peek() === "-") { const o = s[i++], r = term(); v = o === "+" ? v + r : v - r; } return v; }
    try { const v = expr(); return i === s.length && isFinite(v) ? v : NaN; } catch (e) { return NaN; }
  }
  const numOf = t => { const m = /-?\d[\d,]*(\.\d+)?/.exec(String(t || "")); return m ? parseFloat(m[0].replace(/,/g, "")) : NaN; };
  const close = (a, b) => Math.abs(a - b) <= 0.0006 * Math.max(1, Math.abs(b));      // 0.06% tak: gol karne ki chhoot

  // solved example: sutra khud hal karke AI ke jawab se milao -> "ok" | "bad" | "na" (sutra ya jawab nahi diya)
  function checkEg(it) {
    if (!it || !it.e || it.av === "" || it.av == null) return "na";
    const v = calc(it.e), a = numOf(it.av); if (isNaN(v) || isNaN(a)) return "na";
    return close(v, a) ? "ok" : "bad";
  }
  // diagram ke aankde: samkon tribhuj (a^2 + c^2 = b^2) aur aayat (l^2 + w^2 = d^2) mel khaye
  function checkGeo(d) {
    if (!d || d.t !== "geo" || !d.l) return "ok";
    const L = d.l;
    if (d.s === "tri" && d.rt && L.a && L.b && L.c) { const a = numOf(L.a), b = numOf(L.b), c = numOf(L.c); if (![a, b, c].some(isNaN)) return close(a * a + c * c, b * b) ? "ok" : "bad"; }
    if (d.s === "rect" && L.l && L.w && L.d) { const l = numOf(L.l), w = numOf(L.w), dd = numOf(L.d); if (![l, w, dd].some(isNaN)) return close(l * l + w * w, dd * dd) ? "ok" : "bad"; }
    return "ok";
  }
  function verifyExamples(items) {
    const out = []; let dropped = 0, checked = 0;
    for (const it of items) {
      if (it.k === "eg") { const r = checkEg(it); if (r === "bad") { dropped++; continue; } if (r === "ok") { it.vf = 1; checked++; } else it.u = 1; }
      else if (it.k === "dg" && checkGeo(it.d) === "bad") { dropped++; continue; }
      out.push(it);
    }
    return { items: out, dropped, checked };
  }

  // ---------- AI: outline
  const OSYS = "Tum competitive exam ke senior teacher ho. Ek lesson ka naam diya gaya hai. Is lesson ko POORA CHAPTER maanke, exam ke hisaab se uske 6-12 subtopic ka outline banao, us kram mein jis kram mein padhna chahiye (parichay se shuru, nichod/exam-point par khatam). Pehle se likhe points ko bhi dhyan mein rakho (unhe dohraana nahi, par unka subtopic list mein ho sakta hai). Sirf standard, pakke subtopic. Sirf ek JSON do: {\"subtopics\":[{\"n\":\"subtopic ka chhota Hindi naam\",\"g\":\"isme kya-kya aayega, ek line\"}]}.";
  function parseOutline(raw) {
    const s = String(raw || ""), a = s.indexOf("{"), b = s.lastIndexOf("}"); let j = null;
    if (a >= 0 && b > a) { try { j = JSON.parse(s.slice(a, b + 1)); } catch (e) { j = null; } }
    const l = (j && Array.isArray(j.subtopics) ? j.subtopics : []).slice(0, 12).map(x => ({ n: norm(x && x.n).slice(0, 60), g: norm(x && x.g).slice(0, 160) })).filter(x => x.n);
    return l.length >= 2 ? l : [];
  }
  const CSYS = (math) => "Tum competitive exam ke senior teacher aur notes-lekhak ho. Ek lesson ke kuch subtopic diye gaye hain. Har subtopic ke poore, exam-yogya NOTES likho jaise topper ki saaf copy: paribhasha, prakar, mukhya tathya aur aankde, karan-prabhav, udaharan, apwad, formula/niyam, exam mein poochhi jaane wali baatein, yaad rakhne ki trick. Sirf pakki, sahi jaankari; kisi aankde/tareekh par bharosa na ho to mat likho. 'Pehle se save' wali baatein dohrao mat.\n" +
    "Har item mein: s = subject, tp = lesson ka naam (jo diya gaya hai wahi), h = subtopic ka naam (jo diya gaya hai wahi), k = prakar:\n" +
    "- 'sum': subtopic ka 'सार' 1-2 line (har subtopic ka ek, sabse pehle).\n" +
    "- 'point': ek poora note-point 1-3 line, kram se.\n" +
    "- 'tbl': table, x = shirshak, r = [[header..],[row..],..].\n" +
    "- 'dg': diagram jahan baat saaf hoti ho; x = Hindi mein 1-2 line ki vyakhya, d = spec (neeche). Jis subtopic mein aakriti/prakriya/chakra/kram/vargikaran hai uska diagram ZAROORI; Maths mein har aakriti ke saath uski aakriti (geo). Har subtopic mein zyada se zyada 2.\n" +
    "- 'trick': yaad rakhne ki pakki trick (ai = true).\n" +
    (math ? "- 'eg': solved example: x = sawal aur charan-dar-charan hal (Hindi, saaf), e = SIRF ganit-sutra jisse jawab nikalta hai (sirf ankon aur + - * / ^ ( ) sqrt() pi, koi shabd nahi, jaise (22/7)*7*7*10), a = antim sankhyatmak jawab (sirf sankhya). Har subtopic mein 2-3 example, alag-alag star ke. Jawab pakka sahi hona chahiye, e aur a aapas mein mel khane chahiye.\n" : "") +
    root.mmNotes.DGSPEC + root.mmNotes.LANGR +
    "Sirf ek JSON do: {\"items\":[{\"s\":\"..\",\"tp\":\"..\",\"h\":\"..\",\"k\":\"sum\",\"x\":\"..\"},{\"s\":\"..\",\"tp\":\"..\",\"h\":\"..\",\"k\":\"point\",\"x\":\"..\"}],\"skip\":\"\"}";

  // ---------- web jaanch
  const VSYS = "Tum tathya-jaanchne wale ho. Neeche kuch tathya hain, har ek ke saath 'Web results' hain. Sirf unhi results ke aadhar par jaancho (apni yaaddasht se nahi). Har tathya ke liye JSON object: {\"n\":number,\"v\":\"ok\" agar results se milta hai, \"galat\" agar results saaf virodh karte hain, \"na\" agar results se pakka nahi,\"fix\":\"galat ho to results ke hisaab se sahi tathya ek vaakya mein (Hindi), warna khaali\"}. 'galat' tabhi jab results saaf virodh karein; results mein na milne par 'na'. Sirf ek JSON array do.";
  function parseVerdicts(raw, nmax) {
    const s = String(raw || ""), a = s.indexOf("["), b = s.lastIndexOf("]"); let arr = [];
    if (a >= 0 && b > a) { try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { arr = []; } }
    const out = {};
    for (const x of Array.isArray(arr) ? arr : []) { if (x && Number.isInteger(x.n) && x.n >= 0 && x.n < nmax) out[x.n] = { v: x.v === "ok" || x.v === "galat" ? x.v : "na", fix: norm(x.fix).slice(0, 400) }; }
    return out;
  }
  // jaanchne layak: AI ne jode, aankda/tareekh wale points (Maths/Reasoning mein nahi: wahan ganit-jaanch hai)
  const MATHY = new Set(["Maths", "Reasoning"]);
  function pickFacts(items, max) {
    const out = [];
    items.forEach((it, idx) => { if (out.length < (max || 8) && it.k === "point" && it.ex && !MATHY.has(it.s) && /\d{2,}/.test(it.x)) out.push(idx); });
    return out;
  }
  function applyVerdicts(items, picks, verdicts) {
    const drop = new Set(); let fixed = 0, unsure = 0, ok = 0;
    picks.forEach((idx, n) => {
      const v = verdicts[n]; if (!v) { items[idx].u = 1; unsure++; return; }
      if (v.v === "ok") { items[idx].chk = "ok"; ok++; }
      else if (v.v === "galat") { if (v.fix) { items[idx].x = v.fix; items[idx].chk = "fix"; fixed++; } else drop.add(idx); }
      else { items[idx].u = 1; unsure++; }
    });
    return { items: items.filter((_, i) => !drop.has(i)), fixed, unsure, ok, dropped: drop.size };
  }
  async function tavily(query) {
    const ks = root.mmNotes.keys("tavily"), payload = { query, max_results: 3, include_answer: false };
    for (const k of ks.length ? ks : [""]) {
      try { const r = await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ key: k }, payload)) }); if ((r.headers.get("content-type") || "").includes("json") && r.ok) return ((await r.json()).results || []).slice(0, 3); } catch (e) { /* seedha try karo */ }
      if (!k) continue;
      try { const r = await fetch("https://api.tavily.com/search", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + k }, body: JSON.stringify(payload) }); if (r.ok) return ((await r.json()).results || []).slice(0, 3); } catch (e) { /* agli key */ }
    }
    return null;
  }
  const examName = () => { try { const e = (JSON.parse(localStorage.getItem("mm-din") || "{}").exams || [])[0]; return e && e.n ? e.n : ""; } catch (e) { return ""; } };

  // ---------- poora chapter: DRAFT items (save nahi) + hisaab
  async function build(subject, lesson, T, hooks) {
    hooks = hooks || {}; const say = hooks.say || (() => {}), AI = N().askImages, math = MATHY.has(subject);
    const have = T.pts.map(p => (p.k === "tbl" ? "[table] " : "") + p.t.slice(0, 70)).slice(-40).join("\n");
    say("🧭 Chapter ka outline ban raha hai…");
    const outline = parseOutline(await AI(OSYS, "Subject: " + subject + "\nLesson: " + lesson + (examName() ? "\nExam: " + examName() : "") + "\nPehle se likhe points:\n" + (have || "(kuch nahi)"), []));
    if (!outline.length) throw new Error("Chapter ka outline nahi ban paaya. Dobara try karo.");
    const all = [], stat = { subtopics: outline.length, calls: 1, noted: [] };
    for (let k = 0; k < outline.length; k += 3) {
      const part = outline.slice(k, k + 3); say("📖 Subtopic " + (k + 1) + "-" + (k + part.length) + " / " + outline.length + " ke notes ban rahe hain…");
      const raw = await AI(CSYS(math), "Subject: " + subject + "\nLesson (tp): " + lesson + (examName() ? "\nExam: " + examName() : "") + "\nIn subtopic ke notes likho:\n" + part.map((x, i) => (i + 1) + ". " + x.n + " — " + x.g).join("\n") + "\n\nPehle se save (dohrana mat):\n" + (have || "(kuch nahi)"), []);
      const r = N().parseAI(raw, 0); stat.calls++;
      if (!r || !r.items.length) { stat.noted.push("Subtopic " + (k + 1) + "-" + (k + part.length) + " ke notes nahi aaye"); continue; }
      for (const it of r.items) { it.s = subject; it.tp = lesson; if (it.k === "point" || it.k === "trick") it.ex = true; all.push(it); }
    }
    if (!all.length) throw new Error("Chapter ke notes nahi aaye. Dobara try karo.");
    all.splice(0, all.length, ...N().autoDiagrams(all));
    let res = verifyExamples(all); stat.mathDropped = res.dropped; stat.mathChecked = res.checked; let items = res.items;
    // web se tathya jaanch (Tavily)
    const picks = pickFacts(items, 8);
    if (picks.length) {
      say("🌐 " + picks.length + " tathya web se jaanche ja rahe hain…");
      const web = []; for (const idx of picks) { try { web.push(await tavily(lesson + " " + items[idx].x.slice(0, 90))); } catch (e) { web.push(null); } }
      if (web.some(Boolean)) {
        const txt = picks.map((idx, n) => "Tathya " + n + ": " + items[idx].x + "\nWeb results:\n" + ((web[n] || []).map((x, i) => (i + 1) + ". " + norm(x.title) + " — " + norm(x.content).slice(0, 450)).join("\n") || "(koi result nahi)")).join("\n\n=====\n\n").replace(/^Tathya (\d+)/gm, "Tathya $1");
        try { const v = parseVerdicts(await AI(VSYS, txt + "\n\nSirf JSON array.", []), picks.length); stat.calls++; const a = applyVerdicts(items, picks, v); items = a.items; stat.web = { ok: a.ok, fixed: a.fixed, unsure: a.unsure, dropped: a.dropped }; }
        catch (e) { stat.noted.push("Web jaanch ka jawab nahi aaya"); }
      } else stat.noted.push("Web jaanch nahi ho paayi (Tavily key/limit). Naye tathya AI ki yaaddasht se hain");
    }
    return { items, stat };
  }
  root.mmChapter = { calc, checkEg, checkGeo, verifyExamples, parseOutline, parseVerdicts, pickFacts, applyVerdicts, build, OSYS, CSYS, VSYS };
})(typeof window !== "undefined" ? window : globalThis);
