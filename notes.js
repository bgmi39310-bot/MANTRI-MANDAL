/* notes.js: "Reel notes". Instagram reel se padhai ke notes, subject-wise PDF mein.
   Aap bubble se screen pakadte ho (jitni baar chaho), phir ek baar "Notes banao": sab screenshots ek hi AI call mein jaate hain.
   AI ko pehle se save points ki list bhi jaati hai, taaki sirf naye points judein. Har subject ki apni PDF (Documents/Mantri Notes).
   Sab kuch sirf is phone par: points "mm-rnotes" mein, nakshe/diagram IndexedDB mein. */
(function (root) {
  "use strict";
  const KEY = "mm-rnotes";
  const SUBJ = ["Bhugol", "Itihas", "Polity", "Economy", "Physics", "Chemistry", "Biology", "Maths", "Reasoning", "English", "Hindi", "Current Affairs", "Computer", "Anya"];
  const SYN = [[/bhugol|bhoogol|geograph|भूगोल/i, "Bhugol"], [/itihas|history|इतिहास/i, "Itihas"], [/polity|samvidhan|constitution|राजव्यवस्था|संविधान/i, "Polity"], [/econom|arthshastra|अर्थ/i, "Economy"],
    [/physic|bhautik|भौतिक/i, "Physics"], [/chem|rasayan|रसायन/i, "Chemistry"], [/bio|jeev|जीव|vigyan.*jeev/i, "Biology"], [/math|ganit|गणित|quant/i, "Maths"], [/reason|तर्क/i, "Reasoning"],
    [/engl|अंग्रेज/i, "English"], [/hindi|हिंदी|हिन्दी|vyakaran/i, "Hindi"], [/current|samsamayik|समसामयिक/i, "Current Affairs"], [/comput|कंप्यूटर/i, "Computer"]];
  const canonSubj = x => { const s = String(x || "").trim(); if (SUBJ.includes(s)) return s; for (const [re, n] of SYN) if (re.test(s)) return n; return "Anya"; };
  const norm = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const tok = s => norm(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(w => w.length > 1 || /\d/.test(w));
  function overlap(a, b) { const A = new Set(tok(a)), B = new Set(tok(b)); if (!A.size || !B.size) return { o: 0, j: 0, min: 0 }; let i = 0; for (const w of A) if (B.has(w)) i++; return { o: i / Math.min(A.size, B.size), j: i / (A.size + B.size - i), min: Math.min(A.size, B.size) }; }
  // wahi baat (shabdon ke thode farak ke saath)?
  function isDup(a, b) { const na = norm(a).toLowerCase(), nb = norm(b).toLowerCase(); if (na === nb) return true; const v = overlap(a, b); return v.min >= 3 && (v.o >= 0.85 || v.j >= 0.7); }
  const sameTopic = (a, b) => { const na = norm(a).toLowerCase(), nb = norm(b).toLowerCase(); if (na === nb) return true; const v = overlap(a, b); return v.min >= 1 && v.o >= 0.6 && (v.min >= 2 || v.j >= 0.5); };

  const fresh = () => ({ v: 1, subs: {}, n: 0 });
  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && typeof d === "object" && d.subs && typeof d.subs === "object" && !Array.isArray(d.subs)) { d.n = Number(d.n) || 0; return d; } } catch (e) { /* storage band */ }
    return fresh();
  }
  function save(S) { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
  const ymd = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  // AI ke items ko store mein judo: pehle se hai to chhodo, topic milta ho to wahi topic. Return: kya jud gaya, kya pehle se tha
  function merge(S, items, today) {
    const added = [], dup = [];
    for (const it of items || []) {
      const s = canonSubj(it.s), tp = norm(it.tp).slice(0, 60) || "Anya", k = KINDS.includes(it.k) ? it.k : "point", x = norm(it.x).slice(0, 600);
      if (!x) continue;
      const sub = S.subs[s] || (S.subs[s] = { topics: {}, uri: "", upd: "" });
      const all = Object.values(sub.topics).flatMap(t => t.pts);
      const tn = Object.keys(sub.topics).find(n => sameTopic(n, tp)) || tp;
      if (k === "tbl") {   // table: jo row (pehle column se pehchan) pehle se hai use chhodo, sirf nayi rows jodo
        const rows = cleanRows(it.r); if (!rows.length) continue;
        const have = new Set(all.filter(p => p.k === "tbl").flatMap(p => (p.r || []).map(r => norm(r[0]).toLowerCase()))), head = rows[0], fresh_ = rows.slice(1).filter(r => !have.has(norm(r[0]).toLowerCase()));
        if (!fresh_.length) { dup.push({ s, x }); continue; }
        const T = sub.topics[tn] || (sub.topics[tn] = { pts: [] }); T.pts.push({ k, t: x, r: [head].concat(fresh_), f: "", d: today || ymd() }); sub.upd = today || ymd();
        added.push({ s, tp: tn, k, x }); continue;
      }
      if (all.some(p => p.k !== "tbl" && isDup(p.t, x))) { dup.push({ s, x }); continue; }
      const T = sub.topics[tn] || (sub.topics[tn] = { pts: [] });
      if (k === "sum") { if (T.pts.some(p => p.k === "sum" && (p.h || "") === (it.h || ""))) { dup.push({ s, x }); continue; } const rec = Object.assign({ k, t: x, f: "", d: today || ymd() }, it.h ? { h: it.h } : {}); if (it.h) T.pts.push(rec); else T.pts.unshift(rec); sub.upd = today || ymd(); added.push({ s, tp: tn, k, x }); continue; }
      T.pts.push(Object.assign({ k, t: x, f: it.f || "", d: today || ymd() }, it.ai ? { ai: 1 } : {}, it.ex ? { ex: 1 } : {}, it.d ? { dg: it.d } : {}, it.w ? { w: it.w } : {}, it.h ? { h: it.h } : {}, it.vf ? { vf: 1 } : {}, it.u ? { u: 1 } : {})); sub.upd = today || ymd();
      added.push({ s, tp: tn, k, x });
    }
    for (const s of Object.keys(S.subs)) if (!Object.keys(S.subs[s].topics).length && !S.subs[s].uri) delete S.subs[s];
    return { added, dup };
  }
  // AI ko jaane wali "pehle se save" list: chhoti rakhi hai (har point ke shuruaati shabd), taaki kharcha kam rahe
  function indexText(S, max) {
    max = max || 6000; let out = "";
    for (const [s, sub] of Object.entries(S.subs)) {
      out += s + ":\n";
      for (const [t, T] of Object.entries(sub.topics)) { out += "  " + t + ": " + T.pts.slice(-25).map(p => p.k === "tbl" ? "[table: " + (p.r || []).slice(1).map(r => r[0]).join(", ").slice(0, 160) + "]" : p.t.slice(0, 55)).join(" | ") + "\n"; if (out.length > max) return out.slice(0, max); }
    }
    return out;
  }
  const GFN = root.mmGeom ? " MATHS KI TAYYAR AAKRITI {t:'gf',id:'..',h:'..'} (code se bani, galti-rahit; jahan ye aakriti mile wahan yahi do, apna geo mat banao): " + root.mmGeom.list() + ". " : "";
  const PICN = root.mmFigs ? " TAYYAR CHITRA {t:'pic',id:'..',h:'..'} (asli saaf chitra, Hindi label ke saath; jahan ye chitra mile wahan yahi do, apna draw mat karo): " + root.mmFigs.list() + ". " : "";
  const MAPN = root.mmIndia ? " NAAM SIRF IS SOOCHI SE (rajya || nadi || parvat/pathar || jagah; rajya ka naam doge to wo rajya naksha mein peela rang se dikhega, jaise fasal/mitti/khanij wale rajya): " + root.mmIndia.NAMES_TXT() + ". " : "";
  const PSPEC = "\nHAR 'point' aur 'trick' mein w = us point ki chhoti vyakhya (1-2 line, saral Hindi: kyun / kaise / chhota udaharan; x ko dohrao mat). Maths mein jis point ko chitra se samjha sakte ho usme d bhi do, jo SIRF usi point ki baat dikhaye (aise point ke liye alag 'dg' mat banao). Sahi chitra na ban sake to d mat do.\n" +
    "d = {t:'tf', b:'tri'|'right' (samkon B par)|'equi'|'iso'|'rect'|'square'|'para'|'rhombus'|'trap', s:[['A','D']] (gaadhi rekha), g:[['B','E']] (halki rekha), f:[['A','B','D','S/2']] (rangeen hissa + naam), l:[['A','B','c']] (lambai ka naam), tk:[['B','D',1],['D','C',1]] (barabar nishaan), r:[['A','D','C']] (samkon, beech wala shirsh), a:[['B','A','C','x']] (kon), c:'in'|'circum', p:['G'] (bindu jise dikhana/naam dena hai)}. " +
    "Tribhuj ke bindu pakke hain: D,E,F = BC,CA,AB ke madhya-bindu; G kendrak; I antahkendra; O parikendra; H lambkendra; P,Q,R = A,B,C se lamb ke paad. Chaturbhuj: O vikarn-katan; M,N,P,Q = AB,BC,CD,DA ke madhya-bindu. Koi aur bindu mat likho. Vritt/3D/trikonmiti ke point par d = {t:'gf',id:'..'} (tayyar aakriti, sirf jab point se poori tarah mel khaye).\n";
  const DGSPEC =
    "DIAGRAM SPEC d (sirf ye prakar, JSON; text Hindi): " +
    "{t:'flow',h:'shirshak',n:['charan1','charan2',..]} (kram/prakriya, 2-8) | " +
    "{t:'cycle',h:'..',m:'beech ka shabd',n:[..3-8]} (chakra, jaise jal chakra) | " +
    "{t:'tree',h:'..',r:'jad',c:[{n:'shaakha',c:[{n:'upshaakha'}]}]} (vargikaran/hierarchy, 3 star tak, 14 patte tak) | " +
    "{t:'time',h:'..',n:[['1857','ghatna'],..]} (samay-rekha, 2-9) | " +
    "{t:'layers',h:'..',n:['upar ki parat','..']} (parat, jaise prithvi ki parat, vaayumandal) | " +
    "{t:'pyr',h:'..',n:['shikhar','..','aadhar']} (pyramid, jaise khadya pyramid) | " +
    "{t:'venn',h:'..',s:['A','B'],i:['sirf A','sirf B','dono']} ya 3 samuh ke liye i mein 7 text [A,B,C,AB,BC,AC,ABC] | " +
    "{t:'pie',h:'..',v:[['naam',sankhya],..],u:'ikai'} | {t:'bar',h:'..',v:[['naam',sankhya],..],u:'ikai'} (sirf pakke aankde) | " +
    "{t:'map',h:'..',m:'india',n:['gangā','himālay','nāgpur',..]} (BHARAT KA NAKSHA: n mein sirf in jagahon ke naam jo diye jaayein; code seema, nadi-rekha, parvat-rekha aur nishaan khud banata hai; ek naksha mein 3-14 naam, ek hi vishay ke)." + MAPN + PICN + GFN + " | {t:'geo',s:'tri|rect|circle|cyl|cone|cube|sphere',h:'..',l:{..},rt:true} maths ki aakriti: tri mein l:{A,B,C (shirsh ke naam), a:'BC ki lambai', b:'AC (karn/tirchhi bhuja)', c:'AB (aadhar)'} aur rt:true se B par samkon; rect mein l:{l:'lambai',w:'chaudai',d:'vikarn'}; circle mein l:{r:'..',d:'1' (vyas dikhane ke liye),ch:'1' (jya dikhane ke liye)}; cyl l:{r,h}; cone l:{r,h,l}; cube l:{a}; sphere l:{r}.\n" + PSPEC;
  const LANGR =
    "BHASHA: reel English/Hinglish ho tab bhi notes Hindi medium ke vidyarthi ke liye shuddh Hindi (Devanagari) mein: matlab ka anuvaad, Roman mein transliterate nahi. Mukhya paribhashik shabd ke saath bracket mein English, jaise 'प्रकाश संश्लेषण (Photosynthesis)'. Vyakti/jagah/sanstha ke naam aur formula jaise ke taise. Sirf 'English' subject mein English example English mein rakho, matlab/niyam Hindi mein.\n";
  const NSYS = "Tum competitive exam ke senior teacher aur notes-lekhak ho. Neeche Instagram reels ke screenshots hain, JAISE PAKDE GAYE WAISE KRAM MEIN (Screenshot 0 pehla, phir 1, 2…); ek hi reel/topic ke kai screenshot lagataar aa sakte hain. Tumhara kaam sirf screenshot copy karna NAHI hai: tumhe un par 360° NOTES banane hain, itne poore ki vidyarthi ye padhkar poora topic taiyaar kar sake, bina reel dekhe.\n" +
    "KAISE SOCHO (is kram mein):\n" +
    "1) Har screenshot poora padho (chhota text, caption, subtitle, table, naqsha, diagram) aur tay karo ki topic kaun sa hai (exam ke standard naam se, jaise 'विटामिन', 'सिंधु घाटी सभ्यता', 'त्रिभुज के गुण'). Ek topic ke screenshot jodkar ek hi tp do; alag topic/lesson ko HAMESHA alag tp (kabhi mix mat karo). Har lesson ki alag PDF banti hai, isliye tp ek saaf, standard lesson-naam ho (jaise 'विटामिन', 'सिंधु घाटी सभ्यता'), lamba vaakya nahi. Har item ek hi lesson ka ho.\n" +
    "2) Socho: is topic par exam ke hisaab se poore notes mein kya-kya hona chahiye (parichay/paribhasha, prakar, mukhya tathya aur aankde, karan-prabhav, udaharan, apwad, formula/niyam, exam mein poochhi jaane wali baatein, trick, nichod). Screenshot mein jo hai wo SAB likho (kuch na chhodo), phir jo zaroori hissa screenshot mein nahi hai use apne pakke gyaan se poora karo.\n" +
    "3) Items ko samajhne ke kram mein likho: sum → mukhya points (kram se) → table → diagram → trick → nichod. Alag frames mein dohraayi line ek baar; adhura vaakya agle screenshot se poora.\n" +
    "4) DIAGRAM ZAROORI HAI: agar topic mein koi aakriti (tribhuj, aayat, vritt, belan, shanku, ghan, gola…), prakriya, chakra, kram, vargikaran, parat, samay-rekha ya tulna hai to uska diagram (k = dg) banao. Maths ke topic mein har aakriti/formula ke saath uski aakriti (geo) zaroor, label ke saath. Bina diagram ke aise topic ke notes adhure maane jayenge; kam se kam ek diagram har aise topic mein.\n" +
    "Har item mein: s = subject (inme se ek: " + SUBJ.join(", ") + "); tp = topic ka naam; k = prakar:\n" +
    "- 'sum': topic ka 'सार', 2-3 line: ye kya hai, kyun zaroori. Har topic ka ek, sabse pehle.\n" +
    "- 'point': ek poora note-point (1-3 line). Screenshot ki har baat alag point. Jahan zaroori ho ek chhoti line mein 'kyun/matlab' bhi samjhao, saral Hindi mein. Jo point screenshot mein NAHI tha aur tumne poora karne ke liye jodha, usme ex = true likho (kam se kam 5-10 aise points jab topic adhura ho). Sirf pakka, sahi gyaan; shaky ya andaza kabhi nahi.\n" +
    "- 'tbl': table/list (kai column). x = shirshak, r = [[header..],[row..],..]; text mein likho, har cell chhota. Screenshot ke table ki saari rows likho; zarurat ho to aur rows jodo.\n" +
    "- 'dg': tumhara banaya DIAGRAM. x = Hindi mein 1-2 line: ye diagram kya dikhata hai aur ise kaise padhein. d = spec (neeche). Ek topic mein 1-3 diagram, sirf jahan sach mein madad karein; har label chhota aur shuddh Hindi.\n" +
    "- 'trick': yaad rakhne/sawal hal karne ki trick. Screen par ho to wahi; warna koi mashhoor pakki trick ho to (ai = true).\n" +
    "- 'fig': screenshot ka asli naqsha/tasveer (map jaisa kuch jo hum bana nahi sakte): x = caption, i = screenshot ka number (0 se), b = [x,y,w,h] 0 se 1 ke bhaag mein (crop). Map ki baat 'point' mein bhi likho. Map screenshot mein na ho to map ki jagah koi 'fig' mat banao; sthiti 'point' aur 'tbl' mein likho.\n" +
    DGSPEC +
    LANGR +
    "Sirf pakki, sahi baat likho; kisi aankde/tareekh par bharosa na ho to use mat likho. Instagram ka interface, username, like/comment, timepass caption, ad chhodo. Padhai ki cheez na ho to items khaali rakho aur skip mein ek line likho.\n" +
    "'Pehle se save' list di gayi hai: jo baat (ya table ki row) usme pehle se hai use dobara mat likho; topic ka naam list mein ho to wahi tp use karo. Sirf ek JSON do: {\"items\":[{\"s\":\"Biology\",\"tp\":\"..\",\"k\":\"sum\",\"x\":\"..\"},{\"s\":\"..\",\"tp\":\"..\",\"k\":\"point\",\"x\":\"..\",\"ex\":true},{\"s\":\"..\",\"tp\":\"..\",\"k\":\"dg\",\"x\":\"..\",\"d\":{\"t\":\"flow\",\"n\":[\"..\",\"..\"]}}],\"skip\":\"\"}";
  const cleanRows = r => { const rows = (Array.isArray(r) ? r : []).slice(0, 40).map(x => (Array.isArray(x) ? x : []).slice(0, 6).map(c => norm(c).slice(0, 70))).filter(x => x.some(Boolean)); const w = Math.max(0, ...rows.map(x => x.length)); return rows.length >= 2 && w >= 2 ? rows.map(x => Array.from({ length: w }, (_, i) => x[i] || "")) : []; };
  const KINDS = ["point", "trick", "fig", "tbl", "sum", "dg", "eg"];
  const DG = () => root.mmDiagram;
  function parseAI(raw, nImg) {
    const s = String(raw || ""), a = s.indexOf("{"), b = s.lastIndexOf("}"); let j = null;
    if (a >= 0 && b > a) { try { j = JSON.parse(s.slice(a, b + 1)); } catch (e) { j = null; } }
    if (!j) return null;
    const cl = v => Math.min(1, Math.max(0, Number(v) || 0));
    const items = (Array.isArray(j.items) ? j.items : []).slice(0, 120).map(i => {
      const k = KINDS.includes(i && i.k) ? i.k : "point", o = { s: canonSubj(i && i.s), tp: norm(i && i.tp).slice(0, 60), k, x: norm(i && i.x).slice(0, 600) };
      if (k === "trick" && i.ai === true) o.ai = true;
      if (norm(i && i.h)) o.h = norm(i.h).slice(0, 60);
      if (k === "point" || k === "trick") { if (norm(i.w)) o.w = norm(i.w).slice(0, 300); const d = i.d && DG() && DG().clean(i.d); if (d) o.d = d; }
      if (k === "eg") { o.e = norm(i.e).slice(0, 160); o.av = norm(i.a != null ? i.a : i.av).slice(0, 40); o.ex = true; }
      if (i.ex === true && (k === "point" || k === "trick")) o.ex = true;          // screenshot ke bahar se AI ne poora karne ko jodi baat
      if (k === "dg") { o.d = DG() && DG().clean(i.d); if (!o.d) return null; if (!o.x) o.x = o.d.h || "चित्र"; }
      if (k === "tbl") { o.r = cleanRows(i.r); if (!o.r.length) return null; if (!o.x) o.x = o.r[0].filter(Boolean).join(" / "); }
      if (k === "fig") {
        const bx = Array.isArray(i.b) && i.b.length === 4 ? i.b.map(cl) : [0, 0, 1, 1];
        o.i = Number.isInteger(i.i) && i.i >= 0 && i.i < nImg ? i.i : -1; o.b = [bx[0], bx[1], Math.max(0.05, Math.min(bx[2], 1 - bx[0])), Math.max(0.05, Math.min(bx[3], 1 - bx[1]))];
        if (o.i < 0) return null;
      }
      return o.x ? o : null;
    }).filter(Boolean);
    return { items, skip: norm(j.skip).slice(0, 200) };
  }

  // ---------- PDF (sirf tasveer ke pannon se; Devanagari browser hi sahi banata hai). Samsung Notes import karne par har panna ek page.
  function makePdf(pages) {
    const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
    const push = b => { parts.push(b); len += b.length; }, str = s => push(enc.encode(s));
    push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
    const n = pages.length, total = 2 + 3 * n, obj = (id, fn) => { offs[id] = len; str(id + " 0 obj\n"); fn(); str("\nendobj\n"); };
    obj(1, () => str("<< /Type /Catalog /Pages 2 0 R >>"));
    obj(2, () => str("<< /Type /Pages /Count " + n + " /Kids [" + pages.map((_, i) => (5 + 3 * i) + " 0 R").join(" ") + "] >>"));
    pages.forEach((p, i) => {
      const im = 3 + 3 * i, ct = 4 + 3 * i, pg = 5 + 3 * i, c = "q 595 0 0 842 0 0 cm /Im0 Do Q";
      obj(im, () => { str("<< /Type /XObject /Subtype /Image /Width " + p.w + " /Height " + p.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + p.jpeg.length + " >>\nstream\n"); push(p.jpeg); str("\nendstream"); });
      obj(ct, () => str("<< /Length " + c.length + " >>\nstream\n" + c + "\nendstream"));
      obj(pg, () => str("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 " + im + " 0 R >> >> /Contents " + ct + " 0 R >>"));
    });
    const xr = len; str("xref\n0 " + (total + 1) + "\n0000000000 65535 f \n");
    for (let i = 1; i <= total; i++) str(String(offs[i]).padStart(10, "0") + " 00000 n \n");
    str("trailer\n<< /Size " + (total + 1) + " /Root 1 0 R >>\nstartxref\n" + xr + "\n%%EOF\n");
    const out = new Uint8Array(len); let p = 0; for (const b of parts) { out.set(b, p); p += b.length; } return out;
  }
  const b64ToBytes = d => { const s = atob(String(d).replace(/^data:[^,]*,/, "")), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const bytesToB64 = u => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };

  // ---------- tasveer (nakshe) IndexedDB mein
  const mem = new Map();
  const idb = () => new Promise((ok, no) => { try { const r = indexedDB.open("mm-rn", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } });
  async function figPut(id, data) { mem.set(id, data); try { const db = await idb(); await new Promise((ok, no) => { const t = db.transaction("f", "readwrite"); t.objectStore("f").put(data, id); t.oncomplete = ok; t.onerror = () => no(t.error); }); } catch (e) { /* sirf memory mein */ } }
  async function figGet(id) { if (mem.has(id)) return mem.get(id); try { const db = await idb(); return await new Promise((ok, no) => { const r = db.transaction("f").objectStore("f").get(id); r.onsuccess = () => ok(r.result || ""); r.onerror = () => no(r.error); }); } catch (e) { return ""; } }
  async function figDel(id) { mem.delete(id); try { const db = await idb(); await new Promise(ok => { const t = db.transaction("f", "readwrite"); t.objectStore("f").delete(id); t.oncomplete = ok; t.onerror = ok; }); } catch (e) { /* theek */ } }

  // pakdi hui screens ko bhi IndexedDB mein rakho: window band ho ya page dobara khule to bhi na jayein
  const CAPK = "__caps";
  async function capsSave(caps, thumbs) { try { await figPut(CAPK, JSON.stringify({ caps, thumbs })); } catch (e) { /* theek */ } }
  async function capsLoad() { try { const j = JSON.parse((await figGet(CAPK)) || "null"); if (j && Array.isArray(j.caps)) return { caps: j.caps.filter(x => typeof x === "string").slice(0, 8), thumbs: (j.thumbs || []).slice(0, 8) }; } catch (e) { /* khaali */ } return { caps: [], thumbs: [] }; }
  const load_ = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("tasveer nahi khuli")); im.src = src; });
  async function cropFig(src, b) {
    const im = await load_(src), sx = Math.round(b[0] * im.width), sy = Math.round(b[1] * im.height), sw = Math.max(20, Math.round(b[2] * im.width)), sh = Math.max(20, Math.round(b[3] * im.height));
    const sc = Math.min(1, 900 / sw), c = document.createElement("canvas"); c.width = Math.round(sw * sc); c.height = Math.round(sh * sc);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  }
  // do screenshot lagbhag ek jaise? (16x16 chhota roop milakar)
  async function thumb(src) { const im = await load_(src), c = document.createElement("canvas"); c.width = 32; c.height = 32; const g = c.getContext("2d"); g.drawImage(im, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data, v = []; for (let i = 0; i < d.length; i += 4) v.push((d[i] + d[i + 1] + d[i + 2]) / 3); return v; }
  const sameShot = (a, b) => a && b && a.length === b.length && a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length < 0.8;   // sirf bilkul wahi screen; ek jaisi dikhne wali alag reel nahi

  const FONT = '"Noto Sans Devanagari","Noto Sans","Segoe UI",system-ui,sans-serif', PW = 1240, PH = 1754, M = 90;
  function wrap(g, text, maxW) {
    const out = []; let line = "";
    for (const w of String(text).split(/\s+/)) {
      const t = line ? line + " " + w : w;
      if (g.measureText(t).width <= maxW) { line = t; continue; }
      if (line) out.push(line);
      if (g.measureText(w).width <= maxW) line = w; else { line = ""; for (const ch of w) { if (g.measureText(line + ch).width > maxW) { out.push(line); line = ch; } else line += ch; } }
    }
    if (line) out.push(line); return out;
  }
  // ek subject ki saari notes -> JPEG pannon ki list
  async function renderPages(subject, sub, title) {
    const pages = []; let c, g, y;
    const newPage = () => { c = document.createElement("canvas"); c.width = PW; c.height = PH; g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, PW, PH); y = M; pages.push(c); };
    const need = h => { if (y + h > PH - M - 30) newPage(); };
    newPage(); g.fillStyle = "#2a2470"; g.font = "bold 54px " + FONT; g.textBaseline = "alphabetic"; y += 46; for (const l of wrap(g, title || subject + " : Reel notes", PW - 2 * M)) { g.fillText(l, M, y); y += 62; } y -= 42;
    g.fillStyle = "#777"; g.font = "24px " + FONT; y += 30; g.fillText((title ? subject + " · " : "") + "Mantri Mandal · " + (sub.upd || ymd()), M, y); y += 36;
    for (const [tn, T] of Object.entries(sub.topics)) {
      need(110); g.fillStyle = "#eceaff"; g.fillRect(M - 14, y, PW - 2 * M + 28, 56); g.fillStyle = "#2a2470"; g.font = "bold 34px " + FONT; g.fillText(tn, M, y + 40); y += 84;
      if (T.pts.some(q => q.ex)) { need(40); g.fillStyle = "#1a5fb4"; g.font = "italic 22px " + FONT; g.fillText("नीले अक्षर: स्क्रीनशॉट के अलावा AI द्वारा जोड़े गए पूरक बिंदु", M, y); y += 34; }
      let num = 0, lastH = "";
      for (const p of T.pts) {
        if (p.h && p.h !== lastH) { lastH = p.h; need(90); g.fillStyle = "#2a2470"; g.font = "bold 30px " + FONT; g.fillText("▸ " + p.h, M, y + 10); g.strokeStyle = "#cfcbe8"; g.lineWidth = 2; g.beginPath(); g.moveTo(M, y + 22); g.lineTo(PW - M, y + 22); g.stroke(); y += 58; num = 0; }
        if (p.k === "eg") {
          g.font = "27px " + FONT; const ls = wrap(g, p.t, PW - 2 * M - 20), hh = ls.length * 40 + 56; need(hh + 20);
          g.fillStyle = "#eefbf2"; g.fillRect(M - 10, y - 30, PW - 2 * M + 20, hh); g.fillStyle = "#1f7a4d"; g.font = "bold 24px " + FONT; g.fillText(p.vf ? "उदाहरण ✔ (गणना जाँची गई)" : "उदाहरण (गणना जाँची नहीं)", M, y);
          g.font = "27px " + FONT; g.fillStyle = "#1a5fb4"; ls.forEach((l, i) => g.fillText(l, M, y + 40 + i * 40)); y += hh + 6; continue;
        }
        if (p.k === "fig") {
          const src = p.f ? await figGet(p.f) : ""; if (!src) continue;
          const im = await load_(src), maxW = PW - 2 * M, sc = Math.min(maxW / im.width, 760 / im.height, 1.4), w = im.width * sc, h = im.height * sc;
          need(h + 80); g.strokeStyle = "#cfcbe8"; g.lineWidth = 2; g.strokeRect(M - 2, y - 2, w + 4, h + 4); g.drawImage(im, M, y, w, h); y += h + 34;
          g.fillStyle = "#555"; g.font = "italic 25px " + FONT; for (const l of wrap(g, p.t, maxW)) { need(36); g.fillText(l, M, y); y += 36; } y += 22; continue;
        }
        if (p.k === "dg" && p.dg && DG()) {
          const cv = DG().draw(p.dg, 1000); if (!cv) continue;
          const maxW = PW - 2 * M, sc = Math.min(maxW / cv.width, 820 / cv.height), w = cv.width * sc, h = cv.height * sc;
          need(h + 90); g.strokeStyle = "#cfcbe8"; g.lineWidth = 2; g.strokeRect(M - 2, y - 2, w + 4, h + 4); g.drawImage(cv, M, y, w, h); y += h + 34;
          g.fillStyle = "#555"; g.font = "italic 25px " + FONT; for (const l of wrap(g, p.t, maxW)) { need(36); g.fillText(l, M, y); y += 36; } y += 22; continue;
        }
        if (p.k === "tbl" && p.r && p.r.length) {
          const maxW = PW - 2 * M, nc = p.r[0].length; g.font = "26px " + FONT;
          const lens = p.r[0].map((_, c) => Math.max(...p.r.map(r => Math.min(40, norm(r[c]).length || 1)))), tot = lens.reduce((a, b) => a + b, 0) + nc * 2, cw = lens.map(l => Math.max(110, Math.round(maxW * (l + 2) / tot)));
          const sum = cw.reduce((a, b) => a + b, 0), f = maxW / sum, cws = cw.map(w => Math.floor(w * f));
          if (p.t) { g.font = "bold 28px " + FONT; for (const l of wrap(g, p.t, maxW)) { need(44); g.fillStyle = "#2a2470"; g.fillText(l, M, y); y += 42; } y += 4; }
          p.r.forEach((r, ri) => {
            g.font = (ri === 0 ? "bold " : "") + "25px " + FONT;
            const cells = r.map((t, c) => wrap(g, t, cws[c] - 20)), rh = Math.max(...cells.map(l => l.length)) * 36 + 18;
            need(rh + 4); let x = M;
            r.forEach((_, c) => { g.fillStyle = ri === 0 ? "#eceaff" : (ri % 2 ? "#fff" : "#f7f6ff"); g.fillRect(x, y - 28, cws[c], rh); g.strokeStyle = "#cfcbe8"; g.lineWidth = 1.5; g.strokeRect(x, y - 28, cws[c], rh); g.fillStyle = "#222"; cells[c].forEach((l, li) => g.fillText(l, x + 10, y + li * 36)); x += cws[c]; });
            y += rh;
          }); y += 30; continue;
        }
        if (p.k === "sum") {
          g.font = "27px " + FONT; const ls = wrap(g, p.t, PW - 2 * M - 20), hh = ls.length * 40 + 56; need(hh + 20);
          g.fillStyle = "#eef6ff"; g.fillRect(M - 10, y - 30, PW - 2 * M + 20, hh); g.fillStyle = "#1a5fb4"; g.font = "bold 24px " + FONT; g.fillText("सार", M, y);
          g.font = "27px " + FONT; g.fillStyle = "#222"; ls.forEach((l, i) => g.fillText(l, M, y + 40 + i * 40)); y += hh; continue;
        }
        const trick = p.k === "trick"; g.font = "28px " + FONT; const lines = wrap(g, p.t + (p.u ? " (?)" : ""), PW - 2 * M - (trick ? 70 : 52)), h = lines.length * 42;
        g.font = "25px " + FONT; const why = p.w ? wrap(g, "समझो: " + p.w, PW - 2 * M - 70) : [], cv = p.dg && DG() ? DG().draw(p.dg, 800) : null, sc = cv ? Math.min(560 / cv.width, 360 / cv.height) : 0;
        need(h + 40 + (why.length ? why.length * 36 + 16 : 0) + (cv ? cv.height * sc + 20 : 0));        // point, vyakhya aur chitra ek hi panne par
        g.font = "28px " + FONT;
        if (trick) { g.fillStyle = "#fff6d6"; g.fillRect(M - 10, y - 30, PW - 2 * M + 20, h + 24); g.fillStyle = "#b26a00"; g.font = "bold 24px " + FONT; g.fillText(p.ai ? "TRICK (AI)" : "TRICK", M, y); g.font = "28px " + FONT; }
        else { g.fillStyle = "#2a2470"; g.font = "bold 26px " + FONT; g.fillText(String(++num) + ".", M, y); g.font = "28px " + FONT; }
        g.fillStyle = p.ex ? "#1a5fb4" : "#222"; lines.forEach((l, i) => g.fillText(l, M + (trick ? 0 : 52), y + (trick ? 38 : 0) + i * 42)); y += h + (trick ? 38 : 8) + 14;
        if (why.length) { g.font = "25px " + FONT; g.fillStyle = "#555"; why.forEach((l, i) => g.fillText(l, M + 52, y + i * 36)); y += why.length * 36 + 12; }
        if (cv) { const w = cv.width * sc, ch = cv.height * sc, x = (PW - w) / 2; g.strokeStyle = "#cfcbe8"; g.lineWidth = 2; g.strokeRect(x, y - 20, w, ch); g.drawImage(cv, x, y - 20, w, ch); y += ch + 20; }
      }
      y += 16;
    }
    return pages.map((p, i) => { const g2 = p.getContext("2d"); g2.fillStyle = "#999"; g2.font = "22px " + FONT; g2.textAlign = "right"; g2.fillText(subject + " · " + (i + 1) + "/" + pages.length, PW - M, PH - 40); return { jpeg: b64ToBytes(p.toDataURL("image/jpeg", 0.85)), w: PW, h: PH }; });
  }
  async function buildPdf(subject, sub, title) { return makePdf(await renderPages(subject, sub, title)); }
  // har lesson (topic) ki apni PDF: "Biology - विटामिन.pdf"
  const lessonFile = (s, tn) => (String(s) + " - " + String(tn)).replace(/[^\p{L}\p{N}\p{M} ._-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 70) + ".pdf";
  const buildLesson = (s, tn, T, upd) => buildPdf(s, { topics: { [tn]: T }, upd: upd || ymd() }, tn);

  // ---------- AI: sab screenshot ek hi call mein (Gemini)
  function keys(t) { try { return (JSON.parse(localStorage.getItem("mm-keys") || "{}")[t] || []).map(k => String(k || "").trim()).filter(Boolean); } catch (e) { return []; } }
  async function askImages(system, text, imgs, plain) {   // plain: सादा लिखा जवाब, JSON नहीं
    const ks = keys("gemini"); if (!ks.length) throw new Error("Gemini key nahi mili. App ki Settings mein daalo.");
    const parts = []; imgs.forEach((d, i) => { parts.push({ text: "Screenshot " + i + ":" }, { inline_data: { mime_type: (/^data:([^;,]+)/.exec(d) || [0, "image/jpeg"])[1], data: String(d).replace(/^data:[^,]*,/, "") } }); }); parts.push({ text });
    let last = "AI nahi chala";
    for (const model of ["gemini-3.8-flash", "gemini-3.5-flash-lite"]) for (const key of ks) for (const wait of [2000, 6000, 0]) {
      let r, d;
      try {
        const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 90000);
        try { if (root.mmCount) root.mmCount(); r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, signal: ctl.signal, body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts }], generationConfig: plain ? {} : { responseMimeType: "application/json" } }) }); d = await r.json().catch(() => ({})); } finally { clearTimeout(t); }
      } catch (e) { last = e.name === "AbortError" ? "AI ko der lag gayi" : "Internet dikkat"; break; }
      const out = ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || []).filter(p => !p.thought).map(p => p.text || "").join("");
      if (r.ok && out) return out;
      last = r.status === 429 ? "Gemini ka free limit khatam" : (d.error && d.error.message) || ("Gemini error " + r.status);
      if ((r.status !== 503 && r.status !== 500) || !wait) break;
      await new Promise(ok => setTimeout(ok, wait));
    }
    throw new Error(last);
  }
  // 1) sab screenshots se notes ka DRAFT (AI ek call): items + nakshe crop. Abhi save nahi hota; dikhakar poochha jaata hai
  // AI ne maths ki aakriti ka diagram na banaya ho to standard aakriti khud jodo (formula wahi jo har kitab mein hai)
  const SHAPE_KW = [["tri", /त्रिभुज|triangle/i], ["rect", /आयत|वर्ग|चतुर्भुज|rectangle|square/i], ["circle", /वृत्त|परिधि|त्रिज्या|व्यास|circle/i], ["cyl", /बेलन|cylinder/i], ["cone", /शंकु|cone/i], ["cube", /घनाभ|cube|(^|[\s,।(])घन([\s,।)]|$)/i], ["sphere", /गोला|गोले|sphere/i]];
  const SHAPE_STD = {
    tri: { d: { t: "geo", s: "tri", rt: true, h: "समकोण त्रिभुज", l: { a: "a (लंब)", b: "b (कर्ण)", c: "c (आधार)" } }, x: "समकोण त्रिभुज: आधार c, लंब a, कर्ण b सबसे लंबी भुजा। पाइथागोरस: a² + c² = b²; क्षेत्रफल = ½ × आधार × लंब।" },
    rect: { d: { t: "geo", s: "rect", h: "आयत", l: { l: "l (लंबाई)", w: "b (चौड़ाई)", d: "d (विकर्ण)" } }, x: "आयत: क्षेत्रफल = l × b, परिमाप = 2(l + b), विकर्ण d = √(l² + b²)।" },
    circle: { d: { t: "geo", s: "circle", h: "वृत्त", l: { r: "r (त्रिज्या)", d: "d = 2r (व्यास)", ch: "जीवा" } }, x: "वृत्त: परिधि = 2πr, क्षेत्रफल = πr², व्यास d = 2r। जीवा वृत्त के दो बिंदुओं को जोड़ती है।" },
    cyl: { d: { t: "geo", s: "cyl", h: "बेलन", l: { r: "r", h: "h" } }, x: "बेलन: वक्र पृष्ठ = 2πrh, कुल पृष्ठ = 2πr(r + h), आयतन = πr²h।" },
    cone: { d: { t: "geo", s: "cone", h: "शंकु", l: { r: "r", h: "h", l: "l (तिरछी ऊँचाई)" } }, x: "शंकु: l = √(r² + h²), वक्र पृष्ठ = πrl, कुल पृष्ठ = πr(r + l), आयतन = ⅓πr²h।" },
    cube: { d: { t: "geo", s: "cube", h: "घन", l: { a: "a" } }, x: "घन: आयतन = a³, कुल पृष्ठ = 6a², विकर्ण = a√3।" },
    sphere: { d: { t: "geo", s: "sphere", h: "गोला", l: { r: "r" } }, x: "गोला: आयतन = ⁴⁄₃πr³, पृष्ठ = 4πr²।" }
  };
  const TEMPL = [
    [/जंतु कोशिका|जन्तु कोशिका|animal cell/i, { t: "pic", id: "animalcell", h: "जंतु कोशिका" }, "जंतु कोशिका के अंगक"],
    [/पादप कोशिका|plant cell/i, { t: "pic", id: "plantcell", h: "पादप कोशिका" }, "पादप कोशिका के अंगक"],
    [/माइटोकॉन्ड्रिया|सूत्रकणिका/, { t: "pic", id: "mito", h: "माइटोकॉन्ड्रिया" }, "माइटोकॉन्ड्रिया की संरचना"],
    [/हरितलवक|क्लोरोप्लास्ट/, { t: "pic", id: "chloroplast", h: "हरितलवक" }, "हरितलवक की संरचना"],
    [/केंद्रक|केन्द्रक/, { t: "pic", id: "nucleus", h: "केंद्रक" }, "केंद्रक की संरचना"],
    [/प्लाज़्मा झिल्ली|कोशिका झिल्ली|जीवद्रव्य झिल्ली/, { t: "pic", id: "membrane", h: "प्लाज़्मा झिल्ली" }, "तरल मोज़ेक मॉडल"],
    [/गुणसूत्र|क्रोमोसोम/, { t: "pic", id: "chromosome", h: "गुणसूत्र" }, "गुणसूत्र की संरचना"],
    [/डीएनए|DNA|आनुवंशिक पदार्थ/, { t: "pic", id: "dna", h: "DNA की संरचना" }, "DNA द्विकुंडलिनी"],
    [/जीवाणु|बैक्टीरिया|प्रोकैरियोट/, { t: "pic", id: "bacteria", h: "जीवाणु कोशिका" }, "जीवाणु की संरचना"],
    [/मस्तिष्क|प्रमस्तिष्क|अनुमस्तिष्क/, { t: "pic", id: "brain", h: "मानव मस्तिष्क" }, "मस्तिष्क के भाग"],
    [/नेत्र|आँख|आंख|रेटिना/, { t: "pic", id: "eye", h: "मानव नेत्र" }, "नेत्र की संरचना"],
    [/पुष्प|फूल की संरचना|परागण/, { t: "pic", id: "flower", h: "पुष्प की संरचना" }, "पुष्प के भाग"],
    [/बीजांड|भ्रूणकोष|निषेचन/, { t: "pic", id: "ovule", h: "बीजांड व भ्रूणकोष" }, "बीजांड की संरचना"],
    [/रंध्र|वाष्पोत्सर्जन/, { t: "pic", id: "stomata", h: "रंध्र" }, "खुला व बंद रंध्र"],
    [/पत्ती की (अनुप्रस्थ )?काट|पर्णमध्योतक|खंभ मृदूतक/, { t: "pic", id: "leaf", h: "पत्ती की काट" }, "पत्ती की आंतरिक संरचना"],
    [/द्विबीजपत्री|एकबीजपत्री|तने की (अनुप्रस्थ )?काट/, { t: "pic", id: "stem", h: "तने की काट" }, "द्विबीजपत्री व एकबीजपत्री तना"],
    [/बीज की संरचना|बीजपत्र|भ्रूणपोष/, { t: "pic", id: "seed", h: "बीज की संरचना" }, "द्विबीजपत्री व एकबीजपत्री बीज"],
    [/हृदय|रक्त[- ]?परिसंचरण|रुधिर परिसंचरण|दिल की/, { t: "pic", id: "heart", h: "हृदय की संरचना" }, "हृदय के चार कक्ष: दायाँ-बायाँ अलिंद और दायाँ-बायाँ निलय। नीला = अशुद्ध (ऑक्सीजन-रहित) रक्त, लाल = शुद्ध रक्त।"],
    [/(चट्टान|शैल)[^।]*(चक्र|रूपांतरण)|rock cycle/i, { t: "cycle", h: "चट्टान चक्र", m: "चट्टानें", n: ["आग्नेय चट्टान", "अपक्षय व अपरदन", "अवसादी चट्टान", "ताप व दाब", "रूपांतरित चट्टान", "पिघलकर मैग्मा"] }, "चट्टान चक्र: मैग्मा ठंडा होकर आग्नेय चट्टान बनाता है; टूट-फूट से अवसादी; ताप और दाब से रूपांतरित; फिर पिघलकर मैग्मा।"],
    [/आग्नेय|अवसादी|रूपांतरित/, { t: "tree", h: "चट्टानों के प्रकार", r: "चट्टानें", c: [{ n: "आग्नेय", c: [{ n: "ग्रेनाइट" }, { n: "बेसाल्ट" }] }, { n: "अवसादी", c: [{ n: "बलुआ पत्थर" }, { n: "चूना पत्थर" }] }, { n: "रूपांतरित", c: [{ n: "संगमरमर" }, { n: "स्लेट" }] }] }, "चट्टानों के तीन प्रकार और हर प्रकार के उदाहरण।"],
    [/पृथ्वी की (आंतरिक )?(संरचना|परत)|भू-?पर्पटी|मैंटल|क्रोड/, { t: "layers", h: "पृथ्वी की परतें", n: ["भू-पर्पटी (क्रस्ट): 5–70 किमी", "मैंटल: लगभग 2900 किमी तक", "बाह्य क्रोड: तरल (लोहा-निकल)", "आंतरिक क्रोड: ठोस"] }, "ऊपर से नीचे: भू-पर्पटी → मैंटल → बाह्य क्रोड → आंतरिक क्रोड।"],
    [/जल[- ]?चक्र|वाष्पीकरण|संघनन/, { t: "cycle", h: "जल चक्र", m: "जल", n: ["वाष्पीकरण", "संघनन (बादल बनना)", "वर्षण", "अपवाह व भूजल", "नदी से समुद्र"] }, "जल चक्र: वाष्पीकरण → संघनन → वर्षण → अपवाह → समुद्र।"],
    [/प्रकाश[- ]?संश्लेषण/, { t: "flow", h: "प्रकाश संश्लेषण", n: ["सूर्य का प्रकाश + क्लोरोफिल", "CO₂ (हवा से) + जल (जड़ से)", "पत्ती में ग्लूकोज़ बनता है", "O₂ बाहर निकलती है"] }, "6CO₂ + 6H₂O + प्रकाश → C₆H₁₂O₆ + 6O₂"],
    [/वायुमंडल|वायुमण्डल|क्षोभ ?मंडल|समताप/, { t: "layers", h: "वायुमंडल की परतें", n: ["बहिर्मंडल", "तापमंडल (आयनमंडल)", "मध्यमंडल", "समतापमंडल (ओज़ोन परत)", "क्षोभमंडल (मौसम यहीं)"] }, "ऊपर से नीचे वायुमंडल की पाँच परतें।"],
    [/सौर ?मंडल|ग्रह/, { t: "flow", h: "सूर्य से दूरी का क्रम", n: ["बुध", "शुक्र", "पृथ्वी", "मंगल", "बृहस्पति", "शनि", "अरुण", "वरुण"] }, "सूर्य से दूरी के क्रम में आठ ग्रह।"]
  ];
  function autoDiagrams(items) {
    const groups = new Map();
    items.forEach((it, i) => { const key = canonSubj(it.s) + "\u0001" + (it.tp || ""); (groups.get(key) || groups.set(key, []).get(key)).push(i); });
    const add = [], I = root.mmIndia;
    for (const [key, idxs] of groups) {
      const subj = key.split("\u0001")[0], last = idxs[idxs.length - 1], first = items[idxs[0]];
      const txt = idxs.map(i => (items[i].tp || "") + " " + (items[i].x || "") + " " + (items[i].h || "")).join(" "), ttl = idxs.map(i => (items[i].tp || "") + " " + (items[i].h || "")).join(" ");   // Maths ki aakriti sirf topic/upshirshak se tay hoti hai, kisi line mein shabd aa jaane se nahi (tribhuj ke chapter mein vritt nahi)
      const dgs = idxs.filter(i => items[i].k === "dg" && items[i].d).map(i => items[i].d), have = new Set(dgs.map(d => d.s || d.h || d.t));
      let n = 0;
      const push = (d, x) => { d = DG() && DG().clean(d); if (d) { add.push({ at: last, it: { s: first.s, tp: first.tp, k: "dg", x, d } }); n++; } };
      if (subj === "Maths" && idxs.some(i => items[i].k !== "dg" && items[i].d)) continue;          // har point ka apna chitra hai to alag se aam chitra nahi
      if (subj === "Maths") {
        const GM = root.mmGeom;
        if (GM) for (const id of GM.ids()) { if (n >= 4) break; const f = GM.F[id]; if (!f.kw.test(ttl) || dgs.some(o => o.t === "gf" && o.id === id)) continue; push({ t: "gf", id, h: f.t }, f.cap); }
        if (!n) for (const [sh, re] of SHAPE_KW) { if (n >= 3) break; if (have.has(sh) || !re.test(ttl)) continue; push(SHAPE_STD[sh].d, SHAPE_STD[sh].x); }
      } else {
        if (I && subj !== "English" && subj !== "Hindi" && !dgs.some(d => d.t === "map")) {
          const fs = I.scan(txt), nm = fs.filter(f => f && I.find(f)), need = subj === "Bhugol" ? 2 : 4;
          if (nm.length >= need) push({ t: "map", h: (first.tp || "भारत") + ": नक्शा", m: "india", n: nm.slice(0, 14) }, "नक्शे में दिखाई गई जगहें: " + nm.slice(0, 14).join(", ") + "। (मोटा नक्शा, सही स्थिति समझने के लिए)");
        }
        for (const [re, d, x] of TEMPL) { if (n >= 3) break; const FG = d.t === "pic" && root.mmFigs && root.mmFigs.F[d.id]; if (re.test(FG && FG.svg ? ttl : txt) && !dgs.some(o => o.h === d.h || (d.t === "pic" && o.t === "pic" && o.id === d.id))) push(d, x); }
      }
    }
    if (!add.length) return items;
    const out = items.slice(); add.sort((a, b) => b.at - a.at).forEach(a => out.splice(a.at + 1, 0, a.it));
    return out;
  }
  async function draftNotes(shots, hooks) {
    hooks = hooks || {}; const say = hooks.say || (() => {});
    say("🤖 AI padh raha hai (" + shots.length + " screen)…");
    const S0 = load(), raw = await askImages(NSYS, "Pehle se save:\n" + (indexText(S0) || "(kuch nahi)") + "\n\nAb in screenshots se topic pehchano aur uske 360° notes (screenshot ki har baat + jo zaroori hissa chhoota hai + diagram) do. Jo pehle se save hai use mat dohrao.", shots), r = parseAI(raw, shots.length);
    if (!r) throw new Error("AI ka jawab samajh nahi aaya. Dobara try karo.");
    const items = [];
    for (const it of r.items) {
      if (it.k === "fig") { try { const id = "f" + Date.now().toString(36) + items.length; await figPut(id, await cropFig(shots[it.i], it.b)); it.f = id; } catch (e) { continue; } delete it.i; delete it.b; }
      items.push(it);
    }
    return { items: autoDiagrams(items), skip: r.skip };
  }
  // draft ke har item ke liye: naya hai ya pehle se save (clone par ek-ek karke judkar dekhte hain)
  function tagDraft(items) {
    const S = JSON.parse(JSON.stringify(load()));
    return items.map(it => merge(S, [it], ymd()).added.length > 0);
  }
  const DRK = "__draft";
  async function draftSave(items) { try { await figPut(DRK, JSON.stringify(items)); } catch (e) { /* theek */ } }
  async function draftLoad() { try { const j = JSON.parse((await figGet(DRK)) || "null"); return Array.isArray(j) ? j : []; } catch (e) { return []; } }
  async function draftDiscard(items) { for (const it of items || []) if (it.f) await figDel(it.f); await figDel(DRK); }
  // 2) save: merge, jin subject mein kuch jura unki PDF
  async function saveNotes(items, hooks) {
    hooks = hooks || {}; const say = hooks.say || (() => {});
    const S = load(), res = merge(S, items, ymd());
    const used = new Set(Object.values(S.subs).flatMap(x => Object.values(x.topics).flatMap(t => t.pts.map(q => q.f))));   // jo nakshe pehle se the (dup) unki nayi tasveer hatao
    for (const it of items) if (it.f && !used.has(it.f)) figDel(it.f);
    S.n = (S.n || 0) + 1; if (!save(S)) throw new Error("Phone mein jagah nahi (storage bhar gaya).");
    const lessons = [...new Set(res.added.map(a => a.s + "\u0001" + a.tp))].map(k => k.split("\u0001")), files = [];
    for (const [s, tn] of lessons) {                       // har lesson ki alag PDF; usi lesson ka naya reel usi mein judta hai
      const T = S.subs[s].topics[tn]; if (!T) continue;
      say("📄 " + tn + " ki PDF ban rahi hai…");
      const bytes = await buildLesson(s, tn, T, S.subs[s].upd), name = lessonFile(s, tn), uri = hooks.savePdf ? await hooks.savePdf(name, bytes) : "";
      T.uri = uri || T.uri || ""; T.pdfAt = Date.now(); files.push({ s, tp: tn, name, uri });
    }
    save(S); await figDel(DRK);
    return { added: res.added, dup: res.dup, files };
  }
  async function makeNotes(shots, hooks) {      // draft + turant save (purana seedha raasta)
    const d = await draftNotes(shots, hooks), r = await saveNotes(d.items, hooks); r.skip = d.skip; return r;
  }

  root.mmNotes = { SUBJ, canonSubj, isDup, sameTopic, merge, indexText, parseAI, makePdf, buildPdf, lessonFile, buildLesson, makeNotes, draftNotes, saveNotes, tagDraft, draftSave, draftLoad, draftDiscard, load, save, fresh, figGet, figDel, figPut, cropFig, thumb, sameShot, capsSave, capsLoad, cleanRows, autoDiagrams, askImages, keys, indexText, DGSPEC, LANGR, b64ToBytes, bytesToB64, NSYS, KEY };
})(typeof window !== "undefined" ? window : globalThis);
