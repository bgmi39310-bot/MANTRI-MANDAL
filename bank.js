/* bank.js: pichhle saal ke asli sawal (user apne phone par file se daalta hai; repo mein sawal nahi rehte).
   File: {"bank":1,"exam":"RRB Group D","qs":[[subject, sawal, [4 option], sahi 0-3, (chitra: "data:image/jpeg;base64,...")], ...]} ; IndexedDB "mm-bank" mein har exam alag. */
(function (root) {
  "use strict";
  const subjKey = s => /math|ganit|numer|quant|गणित/i.test(s) ? "Maths" : /reason|intelli|mental|तर्क/i.test(s) ? "Reasoning" : /gk|gs\b|g\.?a\b|general|science|aware|current|विज्ञान|सामान्य/i.test(s) ? "GK/GS" : "";
  // [topic ke naam ki pehchan, sawal ki pehchan]
  const TOPIC = {
    "Maths": [[/number|संख्या पद्धति/i, /विभाज्य|भाज्य|अभाज्य|शेषफल|म\.?स\.?प|ल\.?स\.?प|HCF|LCM|इकाई का अंक|प्राकृत संख्या/], [/percent|प्रतिशत/i, /प्रतिशत|%/], [/profit|loss|लाभ/i, /लाभ|हानि|क्रय|विक्रय|अंकित मूल्य|छूट/], [/ratio|अनुपात/i, /अनुपात/], [/average|औसत/i, /औसत|माध्य/], [/work|कार्य/i, /कार्य|काम |पाइप|नल /], [/speed|distance|time,|चाल/i, /चाल|रेलगाड़ी|km\/h|धारा|नाव/], [/interest|ब्याज/i, /ब्याज/], [/algebra|बीज/i, /समीकरण|बहुपद|का मान ज्ञात|यदि [a-z]/], [/geometry|ज्यामिति/i, /त्रिभुज|कोण|वृत्त|चतुर्भुज|जीवा|स्पर्श/], [/mensur|क्षेत्रमिति/i, /क्षेत्रफल|आयतन|परिमाप|परिधि|बेलन|शंकु|गोला|घनाभ/], [/trigo|त्रिकोण/i, /sin|cos|tan|उन्नयन|अवनमन/], [/data|आंकड़/i, /माध्यिका|बहुलक|आँकड़|आंकड़/]],
    "Reasoning": [[/coding/i, /कूट|कोड/], [/series|श्रृंखला/i, /श्रृंखला|शृंखला/], [/analogy|सादृश्य/i, /संबंधित है|संबंध .*से है/], [/classif|odd/i, /असंगत|भिन्न है|समूह से संबंधित नहीं|जो उस समूह/], [/blood|रक्त/i, /(पिता|माता|भाई|बहन|पुत्र|पुत्री|पति|पत्नी)/], [/direction|दिशा/i, /(उत्तर|दक्षिण|पूर्व|पश्चिम).*(km|मीटर| m )/], [/syllog|न्याय/i, /निष्कर्ष/], [/venn/i, /वेन/], [/order|rank/i, /क्रम में.*स्थान|रैंक|बाएं से.*दाएं से|ऊपर से.*नीचे से/], [/puzzle|seating/i, /बैठे|पंक्ति में|मेज|मंजिल|बक्से|डिब्बे/], [/clock|calendar|घड़ी/i, /घड़ी|कैलेंडर|सप्ताह का कौन-सा दिन|को कौन-सा दिन/]],
    "GK/GS": [[/prachin|ancient|प्राचीन/i, /हड़प्पा|सिंधु घाटी|वैदिक|मौर्य|अशोक|गुप्त|बुद्ध|जैन/], [/madhya|medieval|मध्य/i, /सल्तनत|मुगल|अकबर|विजयनगर|मराठा|शिवाजी|चोल/], [/adhunik|modern|आधुनिक|itihas|इतिहास/i, /गांधी|कांग्रेस|1857|ब्रिटिश|आंदोलन|वायसराय|सत्याग्रह/], [/bhugol|geograph|भूगोल/i, /नदी|पर्वत|मिट्टी|जलवायु|पठार|फसल|अक्षांश|महासागर/], [/polity|samvidhan|संविधान/i, /संविधान|अनुच्छेद|संसद|राष्ट्रपति|लोकसभा|न्यायालय|पंचायत/], [/econom|अर्थ/i, /अर्थव्यवस्था|GDP|बजट|बैंक|मुद्रास्फीति|पंचवर्षीय|कर /], [/physics|भौतिक/i, /बल |वेग|त्वरण|ऊर्जा|प्रकाश|ध्वनि|विद्युत|चुंबक|लेंस|दर्पण/], [/chemis|रसायन/i, /अम्ल|क्षार|धातु|तत्व|यौगिक|अभिक्रिया|परमाणु/], [/biolog|जीव/i, /कोशिका|रक्त|पौध|विटामिन|रोग|हार्मोन|अंग|जीव/], [/current|सामयिक/i, /202[4-6]/], [/science|विज्ञान/i, /ऊर्जा|अम्ल|कोशिका|धातु|प्रकाश|रोग/]]
  };
  TOPIC["Maths"].push([/simplif|सरलीकरण/i, /सरल कीजिए|का मान क्या|÷|×/]);
  function match(subject, topic) {
    const s = subjKey(subject); if (!s) return null;
    const hit = TOPIC[s].find(x => x[0].test(topic));
    if (hit) return q => q[0] === s && hit[1].test(q[1]);
    return /static|mixed|सभी|general knowledge|^gk/i.test(topic) ? q => q[0] === s : null;
  }
  // current affairs wale sawal (saal ke saath purane pad jaate hain): practice aur test dono se bahar
  const TAG = /\([^()]*(?:\([^()]*\))?[^()]*(?:RRB|RPF|SSC|Shift|CBT)[^\n]*\)\s*$/;
  const CUR = /(?<![\d.,])20(1[6-9]|2\d)(?!\d|,\d)|हाल ही|हालही|नवीनतम|(वर्तमान|मौजूदा) (प्रधान ?मंत्री|राष्ट्रपति|उप ?राष्ट्रपति|मुख्य ?मंत्री|राज्यपाल|अध्यक्ष|गवर्नर|मुख्य न्यायाधीश|महासचिव|सचिव)/;
  // purani bank mein kuch GK sawal "Reasoning" mein pade hain (jaise CPI ranking); calendar wale asli reasoning rehte hain
  const NEWS = /सूचकांक|रिपोर्ट|जारी|पुरस्कार|सम्मानित|मंत्री|आयोजित|सरकार|योजना|विश्व कप|चैंपियनशिप|लॉन्च/, CAL = /कैलेंडर|कौन-?सा दिन|सप्ताह|जन्म/;
  const isCurrent = q => { if (q[0] === "Maths") return false; const t = String(q[1]).replace(TAG, ""); return CUR.test(t) && (q[0] === "GK/GS" || (NEWS.test(t) && !CAL.test(t))); };
  const isImg = v => typeof v === "string" && v.length < 200000 && /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+\/]+=*$/.test(v);
  // ek sawal ki pehchan (dobara na aaye): chitra wale mein chitra se, baaki mein sawal + option se
  const key = q => hash(q[4] || q[1] + q[2].join("|"));
  function parse(text) {
    let j = null; try { j = JSON.parse(text); } catch (e) { return null; }
    if (!j || j.bank !== 1 || !Array.isArray(j.qs)) return null;
    const qs = j.qs.filter(r => Array.isArray(r) && typeof r[1] === "string" && (r[1] || isImg(r[4])) && (!r[4] || isImg(r[4])) && Array.isArray(r[2]) && r[2].length === 4 && r[2].every(v => typeof v === "string" && v) && Number.isInteger(r[3]) && r[3] >= 0 && r[3] < 4 && subjKey(r[0]));
    return qs.length ? { exam: String(j.exam || "Exam").slice(0, 40), qs: qs.map(r => [subjKey(r[0]), r[1].slice(0, 900), r[2].map(v => v.slice(0, 200)), r[3]].concat(r[5] || r[6] ? [r[4] || "", String(r[5] || "").slice(0, 60), isImg(r[6]) ? r[6] : /^data:/.test(r[6] || "") ? "" : String(r[6] || "").slice(0, 2500)] : r[4] ? [r[4]] : [])) } : null;   // 6th: chapter, 7th: explain (ho to)
  }
  let cache = null;
  const open = () => new Promise((ok, no) => { const r = indexedDB.open("mm-bank", 1); r.onupgradeneeded = () => r.result.createObjectStore("b", { keyPath: "exam" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction("b", mode), r = fn(t.objectStore("b")); t.oncomplete = () => { db.close(); ok(r.result); }; t.onerror = t.onabort = () => { db.close(); no(t.error); }; }); };
  async function all() { if (!cache) { try { cache = await tx("readonly", s => s.getAll()); } catch (e) { return []; } } return cache; }
  async function add(text, file, sha) {
    const b = parse(text); if (!b) throw new Error("Ye question bank file nahi hai.");
    const had = (await all()).some(x => x.exam === b.exam);           // wahi exam dobara: purani ki jagah nayi, dohri nahi judti
    if (file) b.file = String(file).slice(0, 80);
    if (sha) b.sha = sha;
    await tx("readwrite", s => s.put(b)); cache = null; return { exam: b.exam, n: b.qs.length, had };
  }
  // private repo ki bank files ki list (sirf naam aur size, download nahi); ai/ aur tools/ bank nahi hain
  async function list(api, repo) {
    const t = await api("/repos/" + repo + "/git/trees/main?recursive=1"), have = await all();
    return (t.tree || []).filter(f => f.type === "blob" && /\.json$/i.test(f.path) && !/^(ai|tools)\//.test(f.path)).map(f => {
      const path = f.path.slice(0, 80), old = have.find(b => b.sha === f.sha || b.file === path);
      return { path: f.path, sha: f.sha, size: f.size || 0, exam: old ? old.exam : "", state: !old ? "new" : old.sha === f.sha ? "have" : "update" };
    });
  }
  // ek bank file utaar kar phone mein rakho (bina internet bhi chalegi)
  async function download(api, repo, f) {
    const d = await api("/repos/" + repo + "/git/blobs/" + f.sha);
    const text = new TextDecoder().decode(Uint8Array.from(atob(String(d.content || "").replace(/\s/g, "")), c => c.charCodeAt(0)));
    return parse(text) ? add(text, f.path, f.sha) : null;
  }
  // jo pehle se wahi hai use dobara nahi utarta
  async function fromGithub(api, repo, say, files) {
    const out = { added: [], same: 0, bad: [] };
    for (const f of files || await list(api, repo)) {
      if (f.state === "have") { out.same++; continue; }
      if (say) say(f.path);
      const r = await download(api, repo, f);
      if (r) out.added.push(r); else out.bad.push(f.path);
    }
    return out;
  }
  async function remove(exam) { await tx("readwrite", s => s.delete(exam)); cache = null; }
  // phone ke bank se wo sawal hamesha ke liye hatao jo keep mein nahi; sha rehta hai taaki dobara na utre
  const trim = (banks, keep) => banks.map(b => Object.assign({}, b, { qs: b.qs.filter(q => keep.has(q)) })).filter((b, i) => b.qs.length !== banks[i].qs.length);
  async function prune(keep) {
    const changed = trim(await all(), keep);
    for (const b of changed) await tx("readwrite", s => s.put(b));
    cache = null;
  }
  async function clear() { await tx("readwrite", s => s.clear()); cache = null; }
  const info = async () => (await all()).map(b => ({ exam: b.exam, n: b.qs.length, file: b.file || "" }));
  // jis exam ki taiyari hai uske paper pehle; naam na mile to sab
  async function pool(exam) {
    const bs = await all(), want = /group\s?d|level.?1/i.test(exam) ? /group\s?d/i : /ntpc/i.test(exam) ? /ntpc/i : null;
    const some = want ? bs.filter(b => want.test(b.exam)) : [];
    // jin file ke naam mein kisi exam ka naam nahi (jaise sir ki PDF), wo har exam mein shamil
    return (some.length ? some.concat(bs.filter(b => !/group\s?d|level.?1|ntpc/i.test(b.exam))) : bs).flatMap(b => b.qs).filter(q => !isCurrent(q));
  }
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  const store = () => typeof localStorage !== "undefined" ? localStorage : null;
  const seenList = () => { try { return JSON.parse(store().getItem("mm-bank-seen") || "[]"); } catch (e) { return []; } };
  function choose(qs, subject, topic, n, seen) {
    const m = match(subject, topic); if (!m) return [];
    const list = qs.filter(q => m(q) && !seen.has(key(q)));
    for (let i = list.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; }
    return list.slice(0, n).map(q => Object.assign({ mi: -1, t: topic, q: q[1], o: q[2], a: q[3], e: isImg(q[6]) ? "💡 इसका explain Practice में इसी सवाल पर देखें।" : q[6] || "", f: null, bank: 1 }, q[4] ? { q: "📷 Chitra wala sawal #" + key(q), img: q[4], id: key(q) } : null));
  }
  const pick = async (exam, subject, topic, n) => choose(await pool(exam), subject, topic, n, new Set(seenList()));
  function markSeen(qs) { try { store().setItem("mm-bank-seen", JSON.stringify(seenList().concat(qs.filter(q => q.bank).map(q => q.id || hash(q.q + q.o.join("|")))).slice(-4000))); } catch (e) { /* jagah nahi */ } }
  // AI ke naye sawalon ke liye asli paper ke namoone
  async function samples(exam, subject, topic, n) { const qs = (await pool(exam)).filter(q => !q[4]), s = subjKey(subject); let r = choose(qs, subject, topic, n, new Set()); if (!r.length) r = choose(qs.filter(q => q[0] === s), subject, "mixed", n, new Set()); return r.map(q => q.q + " [" + q.o.join(" / ") + "]"); }
  // galti wale chitra sawal ka chitra id se wapas (localStorage mein chitra nahi rakhte)
  async function image(id) { for (const b of await all()) for (const q of b.qs) if (q[4] && key(q) === id) return q[4]; return null; }
  // number series: agar saaf niyam (antar / doosra-teesra antar / anupaat) mile to sahi agla pad; warna null
  function seriesNext(text) {
    if (!/श्रृंखला|शृंखला|series/i.test(text)) return null;
    const m = /((?:-?\d+(?:\.\d+)?\s*,?\s+){4,}|(?:-?\d+(?:\.\d+)?\s*,\s*){4,})\?\s*[।.]?\s*$/.exec(text); if (!m) return null;
    const a = m[1].match(/-?\d+(?:\.\d+)?/g).map(Number); let rows = [a];
    for (let d = 1; d <= 3; d++) {
      const p = rows[d - 1], r = p.slice(1).map((x, i) => x - p[i]); rows.push(r);
      if (r.length >= (d === 1 ? 3 : 2) && r.every(x => Math.abs(x - r[0]) < 1e-9)) { let v = r[0]; for (let k = d - 1; k >= 0; k--) v += rows[k][rows[k].length - 1]; return v; }
    }
    const q = a.slice(1).map((x, i) => x / a[i]);
    return q.every(x => Number.isFinite(x) && Math.abs(x - q[0]) < 1e-9) ? a[a.length - 1] * q[0] : null;
  }
  root.mmBank = { isCurrent, trim, prune, banks: all, list, download, remove, subjKey, match, parse, add, fromGithub, clear, info, pick, choose, samples, markSeen, image, seriesNext };
})(typeof window !== "undefined" ? window : globalThis);
