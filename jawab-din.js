/* jawab-din.js: "Mera Din". Exam ki tayari ka roz ka saathi.
   Subah ka plan, yaad dilana, shaam ka check-in, AI test, kamzor topic seekhna, bhoole kaam aage badhana, exam calendar.
   Har exam ka apna syllabus (web/template/khud likho -> tick -> save), har topic ka level (Shuru/Theek/Mazboot), syllabus % bar,
   level ke hisaab se Hindi test (chart/aakriti wale sawal ke saath).
   Sab kuch sirf is phone ke browser mein ("mm-din"). Cloud (Supabase) mein kuch nahi jata. AI ko sirf exam/topic ke naam, level aur pichhla number jaate hain. */
(function () {
  "use strict";
  const KEY = "mm-din";
  const TOPICS = {
    "Maths": ["Number system", "Percentage", "Profit & loss", "Ratio & proportion", "Average", "Time & work", "Speed, time, distance", "Simple & compound interest", "Algebra", "Geometry", "Mensuration", "Trigonometry", "Data interpretation"],
    "Reasoning": ["Coding-decoding", "Series", "Analogy", "Classification", "Blood relation", "Direction sense", "Syllogism", "Venn diagram", "Order & ranking", "Puzzle", "Clock & calendar", "Non-verbal"],
    "GK/GS": ["Prachin itihas", "Madhyakaleen itihas", "Adhunik itihas", "Bhugol (Bharat)", "Vishwa bhugol", "Polity (Samvidhan)", "Economy", "General science: Physics", "General science: Chemistry", "General science: Biology", "Current affairs", "Static GK"],
    "Hindi": ["Vyakaran", "Muhavare aur lokoktiyan", "Paryayvachi aur vilom", "Sandhi aur samas", "Gadyansh"],
    "English": ["Grammar", "Vocabulary", "Synonyms & antonyms", "Idioms", "Error spotting", "Reading comprehension", "Cloze test"]
  };
  const pad = n => String(n).padStart(2, "0");
  const ymd = (d = new Date()) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const dayDiff = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // syl: har exam ka apna syllabus {examNaam: {subjects:{Subject:[topic]}, w:{Subject:zor}, src, ts}}
  // lvl: topic ka level 0=Shuru 1=Theek 2=Mazboot; tlast: topic ka pichhla test {c, t, date}
  const fresh = () => ({ exams: [], subs: [{ n: "Maths", w: 3 }, { n: "Reasoning", w: 2 }, { n: "GK/GS", w: 2 }], hrs: 4, tMor: "07:00", tChk: "21:00", custom: {}, past: [], ca: null, plan: null, hist: [], mist: [], streak: 0, sd: "", weak: {}, done: {}, carry: [], tests: [], rem: [], syl: {}, lvl: {}, tlast: {}, tg: {}, tcfg: {}, asked: {}, tn: 0, sir: { items: [], cat: {}, n: 0, seen: [], styles: [] } });
  function load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { d = null; }
    const f = fresh(); d = Object.assign(f, d && typeof d === "object" ? d : {});
    for (const k of ["exams", "subs", "hist", "carry", "tests", "rem", "past", "mist"]) if (!Array.isArray(d[k])) d[k] = f[k];
    for (const k of ["weak", "done", "custom", "syl", "lvl", "tlast", "tg", "tcfg", "asked"]) if (!d[k] || typeof d[k] !== "object" || Array.isArray(d[k])) d[k] = {};
    if (!d.sir || typeof d.sir !== "object" || Array.isArray(d.sir)) d.sir = f.sir;
    for (const k of ["items", "seen", "styles"]) if (!Array.isArray(d.sir[k])) d.sir[k] = [];
    if (!d.sir.cat || typeof d.sir.cat !== "object" || Array.isArray(d.sir.cat)) d.sir.cat = {};
    if (!Number.isFinite(d.sir.n)) d.sir.n = 0;
    return d;
  }
  function save(D) { try { D.hist = D.hist.slice(-120); D.tests = D.tests.slice(-120); for (const k of Object.keys(D.asked || {})) D.asked[k] = D.asked[k].slice(-50); const ak = Object.keys(D.asked || {}); if (ak.length > 120) for (const k of ak.slice(0, ak.length - 120)) delete D.asked[k]; localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* storage band */ } }

  // exam ho gaya: poora hisaab hatao, sirf ek line ka nichod rakho (kamzor/mazboot topic, test ka average) taaki aage samajh bani rahe
  function retire(D, today) {
    const gone = D.exams.filter(e => e.d < today); if (!gone.length) return false;
    const weak = Object.entries(D.weak).filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    const strong = Object.keys(D.done).filter(t => !(D.weak[t] > 0)).slice(-3);
    const tt = D.tests.slice(-30), avg = tt.length ? Math.round(100 * tt.reduce((a, t) => a + t.c / Math.max(1, t.total), 0) / tt.length) : null;
    for (const e of gone) D.past.push({ n: e.n, d: e.d, s: e.n + " (" + e.d + ") ho gaya." + (avg !== null ? " Test ka average " + avg + "%." : "") + (weak.length ? " Kamzor tha: " + weak.join(", ") + "." : "") + (strong.length ? " Achha tha: " + strong.join(", ") + "." : "") });
    for (const e of gone) { const k = sylKey(D, e.n); if (k && !D.exams.some(x => x.d >= today && x.n.toLowerCase() === e.n.toLowerCase())) delete D.syl[k]; }   // ho chuke exam ka syllabus hatao (level/weak topic ke naam se rehte hain)
    D.past = D.past.slice(-8); D.exams = D.exams.filter(e => e.d >= today);
    D.hist = []; D.tests = []; D.carry = []; D.plan = null;       // purana hisaab saaf; weak/done rehte hain agle exam ke liye
    return true;
  }
  // ---------- exam calendar (8)
  const nextExam = D => D.exams.map(e => ({ e, d: dayDiff(ymd(), e.d) })).filter(x => x.d >= 0).sort((a, b) => a.d - b.d)[0] || null;
  function mode(D) { const x = nextExam(D); if (!x) return { k: "aam", l: "Exam ki tareekh daalo to plan uske hisaab se tez/dheema hoga", plus: 0 }; if (x.d <= 7) return { k: "revision", l: "Revision mode: exam bahut paas", plus: 1 }; if (x.d <= 30) return { k: "tez", l: "Tez mode: exam 1 mahine ke andar", plus: 1 }; return { k: "aam", l: "Aaram se aur pakka: exam door hai", plus: 0 }; }

  // ---------- subah ka plan (1, 6, 7)
  function allocate(subs, n) {
    const tot = subs.reduce((a, s) => a + s.w, 0) || 1, raw = subs.map(s => ({ s, x: n * s.w / tot }));
    raw.forEach(r => { r.k = Math.floor(r.x); });
    let left = n - raw.reduce((a, r) => a + r.k, 0);
    raw.sort((a, b) => (b.x - b.k) - (a.x - a.k));
    for (let i = 0; left > 0 && i < raw.length; i++, left--) raw[i].k++;
    return raw;
  }
  // ---------- har exam ka apna syllabus + topic ka level
  const LV = ["Shuru", "Theek", "Mazboot"];
  const sylKey = (D, name) => Object.keys(D.syl || {}).find(k => k.toLowerCase() === String(name || "").trim().toLowerCase()) || "";
  // agle exam ka syllabus (saved ho to). Nahi to null: tab purani aam topic list chalti hai
  function activeSyl(D) { const x = nextExam(D), k = x ? sylKey(D, x.e.n) : ""; return k ? D.syl[k] : null; }
  const lvl = (D, t) => clamp(Math.round(Number(D.lvl && D.lvl[t]) || 0), 0, 2);
  // plan ke liye subject aur unka zor: syllabus ho to uske subject (zor syl.w mein, nahi to "theek"), warna settings wale
  function subjectsOf(D) {
    const s = activeSyl(D); if (!s) return D.subs;
    return Object.keys(s.subjects).map(n => ({ n, w: s.w && s.w[n] !== undefined ? +s.w[n] : 2 })).filter(x => x.w > 0);
  }
  const bank = (D, s) => ((activeSyl(D) ? activeSyl(D).subjects[s] : TOPICS[s]) || []).concat(D.custom[s] || []);
  // topic ka number: Mazboot 100%, Theek 60%, Shuru: padha ho to 25% warna 0
  function topicScore(D, t) {
    const lv = lvl(D, t), studied = !!(D.done[t] || D.tlast[t] || (D.plan && D.plan.tasks.some(x => x.t === t && x.st === "haan")));
    return lv >= 2 ? 1 : lv === 1 ? 0.6 : studied ? 0.25 : 0;
  }
  function sylStats(D, syl) {
    const subs = {}; let n = 0, sum = 0, seen = 0;
    for (const [s, ts] of Object.entries(syl.subjects)) {
      let a = 0, st = 0; for (const t of ts) { const x = topicScore(D, t); a += x; if (x > 0) st++; }
      subs[s] = { n: ts.length, pct: Math.round(100 * a / Math.max(1, ts.length)), seen: st, lv: [0, 1, 2].map(i => ts.filter(t => lvl(D, t) === i).length) };
      n += ts.length; sum += a; seen += st;
    }
    return { n, seen, pct: n ? Math.round(100 * sum / n) : 0, subs };
  }
  function makePlan(D, today) {
    const m = mode(D), subs = subjectsOf(D).filter(s => bank(D, s.n).length);
    if (!subs.length) return null;
    const N = clamp(Math.round(D.hrs * 60 / 45) + m.plus, 2, 10);
    const carry = D.carry.slice(0, 3).map(c => ({ s: c.s, t: c.t, tries: (c.tries || 0), carried: true }));
    const taken = new Set(carry.map(c => c.t)), tasks = carry.slice();
    const need = Math.max(0, N - carry.length);
    for (const r of allocate(subs, need)) {
      const cand = bank(D, r.s.n).filter(t => !taken.has(t)).map(t => {
        const wk = D.weak[t] || 0, dn = D.done[t];
        const since = dn ? clamp(dayDiff(dn, today), 0, 20) : 12;       // kabhi nahi kiya: pehle
        return { t, sc: wk * 3 + since * 0.5 + (2 - lvl(D, t)) + (m.k === "revision" && dn ? 3 : 0) + Math.random() * 0.6, rev: !!dn };   // kam level wale topic pehle
      }).sort((a, b) => b.sc - a.sc).slice(0, r.k);
      for (const c of cand) { taken.add(c.t); tasks.push({ s: r.s.n, t: c.t, rev: c.rev }); }
    }
    const mins = Math.max(20, Math.round(D.hrs * 60 / Math.max(1, tasks.length) / 5) * 5);
    return { date: today, mode: m.k, tasks: tasks.map((t, i) => ({ id: "t" + i, s: t.s, t: t.t, min: mins, q: /Maths|Reasoning/.test(t.s) ? 20 : 15, rev: !!t.rev, carried: !!t.carried, tries: t.tries || 0, st: "" })) };
  }
  // naya din: kal ke adhoore kaam aage (7), kamzor/mazboot topic ka hisaab (6)
  function rollover(D, today) {
    if (!D.plan || D.plan.date === today) return false;
    const carry = [];
    for (const t of D.plan.tasks) {
      if (t.st === "haan") { D.done[t.t] = D.plan.date; D.weak[t.t] = Math.max(0, (D.weak[t.t] || 0) - 1); }
      else {
        D.weak[t.t] = (D.weak[t.t] || 0) + (t.st === "aadha" ? 0.5 : 1);
        if ((t.tries || 0) < 2) carry.push({ s: t.s, t: t.t, tries: (t.tries || 0) + 1 });
      }
    }
    const tot = D.plan.tasks.length, dn = D.plan.tasks.filter(t => t.st === "haan").length;       // aadhe se zyada task hue to din ginta hai
    if (tot && dn * 2 >= tot) { D.streak = D.sd && dayDiff(D.sd, D.plan.date) === 1 ? (D.streak || 0) + 1 : 1; D.sd = D.plan.date; } else D.streak = 0;
    D.hist.push({ date: D.plan.date, tasks: D.plan.tasks.map(t => ({ s: t.s, t: t.t, st: t.st })) });
    D.carry = carry; D.plan = null; return true;
  }

  // ---------- yaad dilana (2): "kal subah 7 baje maths", "30 minute baad paani"
  function parseWhen(txt, now) {
    now = now || new Date(); const s = String(txt || "").toLowerCase();
    let m, at = null, daily = /\b(roz|har din|daily|every day)\b/.test(s);
    if ((m = s.match(/(\d+)\s*(?:min|mint|minute|minut)/))) at = new Date(now.getTime() + m[1] * 60000);
    else if ((m = s.match(/(\d+(?:\.\d+)?)\s*(?:ghante|ghanta|ghnte|hour|hr)/))) at = new Date(now.getTime() + m[1] * 3600000);
    else {
      let h = null, mi = 0;
      if ((m = s.match(/(\d{1,2})\s*[:.]\s*(\d{2})/))) { h = +m[1]; mi = +m[2]; }
      else if ((m = s.match(/(\d{1,2})\s*(?:baje|bje|am|pm|o'?clock)/)) || (m = s.match(/\bat\s*(\d{1,2})\b/))) h = +m[1];
      if (h === null || h > 23 || mi > 59) return null;
      const pm = /\b(pm|shaam|sham|raat|dopahar|dophar)\b/.test(s), am = /\b(am|subah|savere|savera)\b/.test(s);
      if (pm && h < 12) h += (/dopahar|dophar/.test(s) && h > 4 ? 0 : 12);
      if (/dopahar|dophar/.test(s) && h >= 1 && h <= 4) h += 12;
      if (/raat/.test(s) && h === 12) h = 0;
      if (am && h === 12) h = 0;
      at = new Date(now); at.setHours(h, mi, 0, 0);
      if (/\bparso\b/.test(s)) at.setDate(at.getDate() + 2); else if (/\bkal\b/.test(s)) at.setDate(at.getDate() + 1);
      else if (at <= now) at.setDate(at.getDate() + 1);
      if (!pm && !am && !/\b(kal|parso|aaj)\b/.test(s) && at.getTime() - now.getTime() > 12 * 3600000 && h < 12) { /* "6 baje" bina subah/shaam: sabse paas wala */ const alt = new Date(at.getTime() - 12 * 3600000); if (alt > now) at = alt; }
    }
    return at && at > now ? { at: at.getTime(), daily } : null;
  }
  // "12 march", "12/03/2027", "15 din baad": exam ki tareekh bolkar/likhkar batane ke liye
  const MON = { jan: 1, janvari: 1, january: 1, feb: 2, farvari: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, aprail: 4, may: 5, mai: 5, jun: 6, june: 6, jul: 7, july: 7, julai: 7, aug: 8, august: 8, agast: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10, aktubar: 10, nov: 11, november: 11, dec: 12, december: 12 };
  function parseDate(txt, now) {
    now = now || new Date(); const s = String(txt || "").toLowerCase(); let m, d = null, mo = null, y = null;
    if ((m = s.match(/(\d+)\s*din\s*(?:baad|mein|me|bad)/))) { const x = new Date(now); x.setDate(x.getDate() + (+m[1])); return ymd(x); }
    if ((m = s.match(/(\d{1,2})\s*(?:st|nd|rd|th)?\s*(?:of\s*)?([a-z]{3,9})\s*(20\d\d)?/)) && MON[m[2]]) { d = +m[1]; mo = MON[m[2]]; y = m[3] ? +m[3] : null; }
    else if ((m = s.match(/(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?:\s*[\/\-.]\s*(\d{2,4}))?/))) { d = +m[1]; mo = +m[2]; y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : null; }
    if (!d || !mo || d > 31 || mo > 12) return null;
    if (!y) { y = now.getFullYear(); if (new Date(y, mo - 1, d) < new Date(now.getFullYear(), now.getMonth(), now.getDate())) y++; }
    const x = new Date(y, mo - 1, d); return x.getMonth() === mo - 1 ? ymd(x) : null;
  }
  function parseExam(txt, now) {
    const date = parseDate(txt, now); if (!date) return null;
    let name = String(txt).replace(/(\d+)\s*din\s*(?:baad|mein|me|bad)/gi, " ").replace(/\d{1,2}\s*(?:st|nd|rd|th)?\s*(?:of\s*)?[a-zA-Z]{3,9}\s*(?:20\d\d)?/g, " ").replace(/\d{1,2}\s*[\/\-.]\s*\d{1,2}(?:\s*[\/\-.]\s*\d{2,4})?/g, " ")
      .replace(/\b(exam|pariksha|test|hai|hoga|ka|ki|ke|ko|kab|on|mein|me|date|tareekh|meri|mera|mere)\b/gi, " ").replace(/\s+/g, " ").trim();
    return { n: (name || "Exam").slice(0, 40), d: date };
  }
  const clean = t => String(t || "").replace(/\b(yaad\s*dil(?:ana|ao|a do)|remind(?:er)?|mujhe|please)\b/gi, "").replace(/\s+/g, " ").trim() || "Yaad dilana";

  const native = () => typeof Android !== "undefined" && Android && typeof Android.remind === "function";
  function arm(id, at, title, body, daily) { if (!native()) return false; try { Android.remind(id, String(at), title, body, !!daily); return true; } catch (e) { return false; } }
  function disarm(id) { if (native()) try { Android.remindCancel(id); } catch (e) { /* purana app */ } }
  function nextAt(hhmm) { const [h, m] = String(hhmm || "21:00").split(":").map(Number), d = new Date(); d.setHours(h || 0, m || 0, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); return d.getTime(); }
  function armDaily(D) {
    arm("din-mor", nextAt(D.tMor), "🗓️ Mera Din · subah", "Aaj ka plan taiyar hai. Dekh lo.", true);
    arm("din-chk", nextAt(D.tChk), "🗓️ Mera Din · shaam", "Aaj ke task hue? Check-in karo, phir chhota test.", true);
  }

  const fmtAt = at => new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  // Yaad dilana: samay samajhkar D mein rakho aur (Android ho to) alarm lagao. armFn(id, at, title, body, daily) -> bool.
  function remindNow(text, armFn, label) {
    const p = parseWhen(text); if (!p) return null;
    const D = load(), id = "r" + Date.now(), txt = String(label || clean(text)).slice(0, 80);
    D.rem.push({ id, at: p.at, txt, daily: p.daily }); save(D);
    const native = !!(armFn && armFn(id, p.at, "⏰ " + txt, "Mera Din se yaad dilana", p.daily));
    return { id, at: p.at, txt, daily: p.daily, native };
  }
  function examNow(e) {
    const D = load(); D.exams = D.exams.filter(x => !(x.n === e.n && x.d === e.d)); D.exams.push({ n: String(e.n).slice(0, 40), d: e.d }); D.exams.sort((a, b) => a.d.localeCompare(b.d));
    if (!D.plan || !D.plan.tasks.some(t => t.st)) D.plan = makePlan(D, ymd());
    save(D); return D;
  }
  // Web (Tavily) se exam ki tareekh: dhundo, AI se tareekh nikalwao. Hamesha aapki haan ke baad hi calendar mein jaati hai.
  const EXSYS = "Neeche web results hain. Diye gaye exam ki agli (aane wali) tareekh nikaalo. Sirf results mein jo likha hai wahi; andaaza mat lagao. Sirf ek JSON do: {\"d\":\"YYYY-MM-DD\" (pakki tareekh na ho to khaali), \"n\":\"exam ka chhota naam\", \"src\":\"jis site se mili uska link\", \"note\":\"ek line Hinglish: pakki hai ya anumaan, aur kya baki hai\"}.";
  async function lookupExam(name) {
    if (typeof tavilyResults !== "function" || typeof ask !== "function") throw new Error("Web search ya AI abhi taiyar nahi.");
    const y = new Date().getFullYear(), res = await tavilyResults(name + " exam date " + y + " " + (y + 1) + " official notification", 6);
    if (!res.length) throw new Error("Web se kuch nahi mila" + (typeof lastSearchError === "string" && lastSearchError ? ": " + lastSearchError : "."));
    const raw = await ask(EXSYS, "Aaj ki tareekh: " + ymd() + "\nExam: " + name + "\n\nWeb results:\n" + res.map((r, i) => (i + 1) + ". " + r.title + " (" + r.url + ") " + (r.date || "") + "\n" + r.text).join("\n\n"), true);
    let j = {}; try { const a = String(raw).indexOf("{"), b = String(raw).lastIndexOf("}"); j = JSON.parse(String(raw).slice(a, b + 1)); } catch (e) { j = {}; }
    const d = /^\d{4}-\d{2}-\d{2}$/.test(j.d || "") && dayDiff(ymd(), j.d) >= 0 && dayDiff(ymd(), j.d) < 800 ? j.d : "";
    return { n: String(j.n || name).slice(0, 40), d, src: String(j.src || res[0].url).slice(0, 200), note: String(j.note || "").slice(0, 200) };
  }
  // ---------- syllabus: web (Tavily) se dhundo -> AI se subject/topic -> aap tick karo -> save. Web na mile to template ya khud likho.
  const Q_ = TOPICS.Maths, R_ = TOPICS.Reasoning, G_ = TOPICS["GK/GS"], E_ = TOPICS.English, H_ = TOPICS.Hindi;
  const TEMPLATES = {
    "SSC CGL / CHSL": { "Maths": Q_, "Reasoning": R_, "GK/GS": G_, "English": E_ },
    "SSC MTS / GD": { "Maths": Q_.slice(0, 9), "Reasoning": R_, "GK/GS": G_, "Hindi": H_, "English": E_.slice(0, 4) },
    "Railway NTPC / Group D": { "Maths": Q_, "Reasoning": R_, "GK/GS": G_ },
    "Bank PO / Clerk": {
      "Quant": ["Simplification", "Number series", "Quadratic equation", "Percentage", "Profit & loss", "Average", "Ratio & proportion", "Time & work", "Speed, time, distance", "Simple & compound interest", "Mensuration", "Data interpretation"],
      "Reasoning": ["Puzzle", "Seating arrangement", "Syllogism", "Inequality", "Blood relation", "Direction sense", "Coding-decoding", "Input-output", "Order & ranking"],
      "English": ["Reading comprehension", "Cloze test", "Error spotting", "Para jumbles", "Vocabulary", "Grammar"],
      "GA": ["Banking awareness", "Current affairs", "Static GK", "Economy"] },
    "Police / Constable (rajya)": { "GK/GS": G_, "Hindi": H_, "Maths": Q_.slice(0, 9), "Reasoning": R_ },
    "UPSC Prelims": {
      "GS": ["Prachin itihas", "Madhyakaleen itihas", "Adhunik itihas", "Kala aur sanskriti", "Bhugol (Bharat)", "Vishwa bhugol", "Polity (Samvidhan)", "Economy", "Environment & ecology", "Science & tech", "Current affairs"],
      "CSAT": ["Reading comprehension", "Logical reasoning", "Basic numeracy", "Data interpretation"] }
  };
  const norm = s => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const countTopics = subjects => Object.values(subjects || {}).reduce((a, l) => a + l.length, 0);
  // AI/manual se aayi cheez saaf karo: chhote naam, har topic poore syllabus mein alag (kyunki level/kamzori topic ke naam se chalti hai)
  function cleanSyl(raw) {
    const out = {}, used = new Set(), ent = raw && typeof raw === "object" && !Array.isArray(raw) ? Object.entries(raw) : [];
    for (const [s0, arr] of ent.slice(0, 10)) {
      const s = norm(s0).slice(0, 24); if (!s || !Array.isArray(arr)) continue;
      const list = [], mine = new Set();
      for (const x of arr.slice(0, 40)) {
        let t = norm(x).slice(0, 46); if (!t || mine.has(t.toLowerCase())) continue;         // isi subject mein dobara: chhod do
        mine.add(t.toLowerCase());
        if (used.has(t.toLowerCase())) { t = (t + " (" + s + ")").slice(0, 60); if (used.has(t.toLowerCase())) continue; }   // doosre subject mein wahi naam: subject jodkar alag karo
        used.add(t.toLowerCase()); list.push(t);
      }
      if (list.length) out[s] = list;
    }
    return Object.keys(out).length ? out : null;
  }
  const SYLSYS = "Neeche web results hain. Diye gaye exam ke syllabus se subject aur unke topic nikaalo. Sirf results mein jo likha hai wahi; andaaza se badhao mat (kam topic theek hai). Subject ka naam chhota (jaise Maths, Reasoning, GK/GS, English, Hindi). Topic ka naam chhota Roman Hinglish/English mein (jaise 'Percentage', 'Blood relation', 'Prachin itihas'), aur har topic poore syllabus mein alag ho. Zyada se zyada 8 subject, har subject mein 25 topic. Sirf ek JSON do: {\"subjects\":{\"Maths\":[\"topic\",\"topic\"],\"Reasoning\":[\"topic\"]},\"src\":\"jis site se liya uska link\",\"note\":\"ek line Hinglish: kitna pakka hai aur kya kam lagta hai\"}";
  function parseSyl(raw) {
    const s = String(raw || ""), a = s.indexOf("{"), b = s.lastIndexOf("}"); let j = {};
    if (a >= 0 && b > a) { try { j = JSON.parse(s.slice(a, b + 1)); } catch (e) { j = {}; } }
    const sub = cleanSyl(j && j.subjects);
    return { subjects: sub && countTopics(sub) >= 3 ? sub : null, src: String((j && j.src) || "").slice(0, 200), note: String((j && j.note) || "").slice(0, 200) };
  }
  async function lookupSyllabus(name) {
    if (typeof tavilyResults !== "function" || typeof ask !== "function") throw new Error("Web search ya AI abhi taiyar nahi.");
    const y = new Date().getFullYear(), res = await tavilyResults(name + " exam syllabus subjects topics " + y + " official", 8);
    if (!res.length) throw new Error("Web se kuch nahi mila" + (typeof lastSearchError === "string" && lastSearchError ? ": " + lastSearchError : "."));
    const raw = await ask(SYLSYS, "Exam: " + name + "\n\nWeb results:\n" + res.map((r, i) => (i + 1) + ". " + r.title + " (" + r.url + ")\n" + r.text).join("\n\n"), true);
    const r = parseSyl(raw); if (!r.subjects) throw new Error("Web ke results se syllabus ke topic saaf nahi nikle.");
    return { n: name, subjects: r.subjects, src: r.src || res[0].url, note: r.note };
  }
  // khud likha: "Maths: Percentage, Algebra" (har subject nayi line; topic comma se alag; bina subject wali line pichhle subject mein jaati hai)
  function parseManual(txt) {
    const out = {}; let cur = "";
    for (const line of String(txt || "").split(/\n+/)) {
      const m = line.match(/^\s*([^:]{1,24}):(.*)$/), body = m ? m[2] : line;
      if (m) cur = norm(m[1]); else if (!cur) cur = "Anya";
      const items = body.split(/[,;|]/).map(norm).filter(Boolean); if (!items.length) continue;
      (out[cur] = out[cur] || []).push(...items);
    }
    return cleanSyl(out);
  }
  function saveSyl(D, name, subjects, src, today) {
    const nm = norm(name).slice(0, 40), k = sylKey(D, nm) || nm, old = D.syl[k];
    D.syl[k] = { subjects, w: (old && old.w) || {}, src: String(src || "").slice(0, 200), ts: today || ymd() };
    if (!D.plan || !D.plan.tasks.some(t => t.st)) D.plan = makePlan(D, today || ymd());
    return k;
  }

  // ---------- sir ki roz ki PDF: Telegram bot se aaye -> Gemini saar banaye -> current affairs mein judey; AI sir ke topic ka dhang seekhe
  const SIRSYS = "Ye ek sir ki roz ki current affairs PDF hai (competitive exam ki taiyari ke liye). Ye slides ki tarah hai (sirf tasveer, text nahi). Isse padhkar sirf ek JSON do, aur kuch nahi: {\"date\":\"YYYY-MM-DD (PDF ki tareekh; na mile to khaali)\",\"style\":\"ek line shuddh Hindi (Devanagari) mein: ye PDF kis tarah ke topic/dhang ki hai\",\"items\":[{\"c\":\"vishay ki category Hindi mein, inme se ek: राष्ट्रीय, अंतर्राष्ट्रीय, राज्य, अर्थव्यवस्था, राजव्यवस्था, विज्ञान-तकनीक, खेल, पुरस्कार, नियुक्ति, समझौता, रक्षा, पर्यावरण, योजना, रिपोर्ट/सूचकांक, व्यक्तित्व, दिवस, अन्य\",\"t\":\"topic ka chhota naam Hindi mein\",\"s\":\"3-5 line ka poora saar shuddh Hindi (Devanagari) mein: kya hua, kisne, kahan, kab, aankde, kyun zaroori (exam ke nazariye se). Naam, aankde, tareekh bilkul waise jaise PDF mein hain\",\"r\":\"sir ne us slide par apne haath se jo jawab/extra points likhe hain (full form, jagah, tareekh, pichhli baar kahan hua, jodi gayi baat) Hindi mein; haath ka likha nahi ho to khaali\"}]}. Numbered khabar wali slide ka ek item; Revision MCQ / phool-patti / lallantop baatein / GS question jaise abhyas slides ka bhi ek item banao (sawal + sahi jawab s mein, sir ke haath ke extra points r mein), category sawal ke vishay ke hisaab se (kabhi 'Revision' nahi). Haath ka likha saaf na padh paao to wo hissa chhod do, andaza mat lagao. Logo, vigyapan aur kitab ke cover wale pages chhod do. Sirf wahi jo PDF mein likha hai, apni taraf se kuch mat jodo. Sabse zaroori khabar pehle, zyada se zyada 90 items.";
  const dOK = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x || "")) && !isNaN(Date.parse(x));
  function parseSir(raw) {
    const s = String(raw || ""), a = s.indexOf("{"), b = s.lastIndexOf("}"); let j = null;
    if (a >= 0 && b > a) { try { j = JSON.parse(s.slice(a, b + 1)); } catch (e) { j = null; } }
    const items = (j && Array.isArray(j.items) ? j.items : []).slice(0, 90).map(i => ({ c: norm(i && i.c).slice(0, 20) || "Anya", t: norm(i && i.t).slice(0, 70), s: norm(i && i.s).slice(0, 520), r: norm(i && i.r).slice(0, 300) })).filter(i => i.t && i.s);
    return items.length ? { date: j && dOK(j.date) ? j.date : "", style: norm(j && j.style).slice(0, 200), items } : null;
  }
  // PDF ka record judo. Aam se zyada 21 din ki khabar rakho (phone ki jagah bachane ke liye); category ki ginti hamesha badhti hai = sir ka dhang
  function addSir(D, rec) {
    const S = D.sir, d = rec.date || ymd(), today_ = ymd();
    for (const i of rec.items) { S.items.push({ d, c: i.c, t: i.t, s: i.s, r: i.r || "", f: rec.from || "" }); S.cat[i.c] = (S.cat[i.c] || 0) + 1; }
    S.items = S.items.filter(i => dayDiff(i.d, today_) <= 21).slice(-400);
    const cs = Object.entries(S.cat).sort((a, b) => b[1] - a[1]).slice(0, 30); S.cat = Object.fromEntries(cs);
    S.n++; if (rec.id) S.seen = S.seen.concat(rec.id).slice(-60);
    if (rec.style) S.styles = S.styles.concat({ d, s: rec.style }).slice(-5);
    S.last = today_;
  }
  // pichhle 7 din ke sir ke points (AI ko dene ke liye)
  function sirFacts(D, n) {
    const t0 = ymd(), it = (D.sir.items || []).filter(i => dayDiff(i.d, t0) <= 7).sort((a, b) => b.d.localeCompare(a.d)).slice(0, n || 12);
    return it.map(i => "- " + i.c + ": " + i.t + " — " + i.s + (i.r ? " (sir ne likha: " + i.r + ")" : "")).join("\n");
  }
  // sir ka dhang: kin category par zor, haal ke topic, PDF ka style. Isse web khoj aur AI ka dhyan usi taraf jaata hai
  function sirProfile(D) {
    const S = D.sir; if (!S || !S.n) return { cats: [], txt: "" };
    const cats = Object.entries(S.cat).filter(c => c[0] !== "Revision").sort((a, b) => b[1] - a[1]).slice(0, 5), t0 = ymd();
    const rec = [...new Set((S.items || []).filter(i => dayDiff(i.d, t0) <= 7).map(i => i.t))].slice(-12);
    const st = S.styles.length ? S.styles[S.styles.length - 1].s : "";
    return { cats: cats.map(c => c[0]), txt: "Sir (" + S.n + " PDF dekhi) in vishayon par zor dete hain: " + cats.map(c => c[0] + " (" + c[1] + ")").join(", ") + "." + (rec.length ? " Haal ke topic: " + rec.join("; ") + "." : "") + (st ? " PDF ka dhang: " + st : "") };
  }
  const toB64 = buf => { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const TGTOK = /^\d{5,12}:[\w-]{30,60}$/;
  async function tgApi(tok, method, params) {          // seedha Telegram; browser rok de to apne /api/tg se
    let r;
    try { r = await fetch("https://api.telegram.org/bot" + tok + "/" + method, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(params || {}) }); }
    catch (e) { r = await fetch("/api/tg", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: tok, method, params: params || {} }) }); }
    const d = await r.json().catch(() => ({}));
    if (!d.ok) throw new Error("Telegram: " + (d.description || d.error || "jawab nahi aaya"));
    return d.result;
  }
  async function tgFile(tok, path) {
    try { const r = await fetch("https://api.telegram.org/file/bot" + tok + "/" + path); if (r.ok) return toB64(await r.arrayBuffer()); } catch (e) { /* neeche proxy */ }
    const r = await fetch("/api/tg", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: tok, file_path: path }) }), d = await r.json().catch(() => ({}));
    if (!d.b64) throw new Error("PDF nahi utri" + (d.error ? ": " + d.error : "."));
    return d.b64;
  }
  async function geminiPdf(b64, system, text) {
    const keys = typeof getKeys === "function" ? getKeys("gemini") : [];
    if (!keys.length) throw new Error("PDF padhne ke liye Settings mein Gemini key chahiye.");
    let last = "";
    for (const model of ["gemini-3.8-flash", "gemini-3.5-flash-lite"]) for (const key of keys) {
      try {
        if (typeof mmCount === "function") mmCount();
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts: [{ inline_data: { mime_type: "application/pdf", data: b64 } }, { text }] }], generationConfig: { responseMimeType: "application/json" } }) });
        const d = await r.json().catch(() => ({}));
        if (r.ok) { const out = ((d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || []).filter(p => !p.thought).map(p => p.text || "").join(""); if (out) return out; last = "Gemini ne khaali jawab diya."; }
        else last = r.status === 429 ? "Gemini ka free limit khatam." : (d.error && d.error.message) || ("Gemini error " + r.status);
      } catch (e) { last = "Internet dikkat (" + e.message + ")"; }
    }
    throw new Error(last || "Gemini nahi chala.");
  }
  const fwdName = m => {
    const o = m.forward_origin || {}, u = o.sender_user || m.forward_from || {};
    return norm(o.sender_user_name || m.forward_sender_name || [u.first_name, u.last_name].filter(Boolean).join(" ") || (o.chat && o.chat.title) || (m.forward_from_chat && m.forward_from_chat.title) || "");
  };
  // Seedhi PDF (file chuno / Share se): bot ke bina. Wahi padhai, wahi record. id = naam+size, dobara dene par chhod di jaati hai
  async function sirPdf(b64, name, size) {
    let D = load(); const id = "f:" + String(name || "pdf").slice(0, 60) + ":" + (size || b64.length);
    if (D.sir.seen.includes(id)) return { added: 0, dup: true };
    const rec = parseSir(await geminiPdf(b64, SIRSYS, "PDF ka naam: " + (name || "") + ". Aaj: " + ymd()));
    D = load();
    if (!rec) { D.sir.seen = D.sir.seen.concat(id).slice(-60); save(D); throw new Error("\"" + (name || "PDF") + "\" se current affairs nahi nikle."); }
    addSir(D, Object.assign(rec, { id, from: "" })); save(D);
    return { added: 1, n: rec.items.length };
  }
  async function sirFile(file) {
    if (!file) throw new Error("File nahi mili.");
    if (!(file.type === "application/pdf" || /\.pdf$/i.test(file.name || ""))) throw new Error("Sirf PDF chuno.");
    if (file.size > 14 * 1024 * 1024) throw new Error("PDF bahut badi hai (14 MB se zyada).");
    return sirPdf(toB64(await file.arrayBuffer()), file.name, file.size);
  }
  // bot ko aayi nayi PDF utha kar Gemini se saar banwao. Ek baar mein zyada se zyada 3. Net/limit ki dikkat par ruk jao (PDF agli baar phir milegi)
  async function tgSync() {
    let D = load(); const tok = D.tg.token; if (!tok) throw new Error("Pehle bot ka token daalo.");
    const ups = (await tgApi(tok, "getUpdates", { offset: D.tg.off || 0, limit: 50, timeout: 0, allowed_updates: ["message"] })).sort((a, b) => a.update_id - b.update_id);
    let added = 0, skipped = 0, off = D.tg.off || 0, err = "";
    for (const u of ups) {
      const m = u.message; D = load();
      const done = () => { off = u.update_id + 1; };
      if (!m || !m.chat || m.chat.type !== "private") { done(); continue; }
      if (!D.tg.chat) { D.tg.chat = m.chat.id; save(D); }                 // pehle bhejne wala hi malik
      if (m.chat.id !== D.tg.chat) { done(); continue; }
      const doc = m.document;
      if (!doc || !(doc.mime_type === "application/pdf" || /\.pdf$/i.test(doc.file_name || ""))) { done(); continue; }
      const from = fwdName(m), who = norm(D.tg.who).toLowerCase();
      if (who && from && !from.toLowerCase().includes(who)) { skipped++; done(); continue; }
      if (D.sir.seen.includes(doc.file_unique_id)) { done(); continue; }
      if (added >= 3) break;
      if (doc.file_size > 14 * 1024 * 1024) { skipped++; err = "PDF bahut badi (14 MB se zyada), chhodi."; done(); continue; }
      try {
        const f = await tgApi(tok, "getFile", { file_id: doc.file_id }), b64 = await tgFile(tok, f.file_path);
        const rec = parseSir(await geminiPdf(b64, SIRSYS, "PDF ka naam: " + (doc.file_name || "") + ". Aaj: " + ymd()));
        D = load();
        if (!rec) { D.sir.seen = D.sir.seen.concat(doc.file_unique_id).slice(-60); err = "\"" + (doc.file_name || "PDF") + "\" se current affairs nahi nikle."; skipped++; }
        else { addSir(D, Object.assign(rec, { id: doc.file_unique_id, from })); added++; }
        D.tg.off = u.update_id + 1; save(D); done();
      } catch (e) { err = e.message || "PDF nahi padh payi"; break; }
    }
    D = load(); D.tg.off = Math.max(D.tg.off || 0, off); D.tg.last = Date.now(); save(D);
    return { added, skipped, err, total: D.sir.n };
  }

  // Roz ka current affairs (web se): 5 khabar + 1 sawal. Din mein ek baar, phone par yaad.
  async function caBrief() {
    let D = load();
    if (D.tg.token && Date.now() - (D.tg.last || 0) > 20 * 60000) { try { await tgSync(); } catch (e) { /* sir ki PDF na mile to web wali khabar chalti rahe */ } D = load(); }
    const sirN = D.sir.n || 0; if (D.ca && D.ca.date === ymd() && (D.ca.sirN || 0) === sirN && D.ca.hi) return D.ca.text;
    const sir = sirFacts(D, 16), prof = sirProfile(D);
    if (!sir && (typeof tavilyResults !== "function" || typeof ask !== "function")) throw new Error("Web search ya AI abhi taiyar nahi.");
    if (typeof ask !== "function") throw new Error("AI abhi taiyar nahi.");
    let res = [];
    if (typeof tavilyResults === "function") { try { res = await tavilyResults("India current affairs today " + ymd() + " important news for competitive exams" + (prof.cats.length ? " " + prof.cats.slice(0, 3).join(" ") : ""), 8, { topic: "news" }); } catch (e) { if (!sir) throw e; } }
    if (!res.length && !sir) throw new Error("Web se khabar nahi mili" + (typeof lastSearchError === "string" && lastSearchError ? ": " + lastSearchError : "."));
    const sys = "Tum competitive exam ke teacher ho. " + (sir ? "Neeche 'Sir ki PDF ke points' sabse bharosemand hain: unhe pehle rakho aur har ek ke aage 🧑‍🏫 lagao; phir web results se baaki. " + (prof.txt ? prof.txt + " Web wali khabar bhi inhi prakar ki chuno. " : "") : "") +
      "Diye gaye results se hi, exam ke nazariye se " + (sir ? "zyada se zyada 8" : "5") + " sabse zaroori taaza khabar likho: har ek 1-2 line saar shuddh Hindi (Devanagari) mein; naam, sankhya, tareekh aur sanstha ke naam (jaise RBI, DRDO) jaise ke taise. Poora jawab Hindi mein ho, Hinglish bilkul nahi. Phir 'आज का सवाल:' likhkar ek MCQ (4 options) aur uska jawab, wo bhi Hindi mein. Sirf plain text, bina markdown. Results mein jo nahi hai wo mat likho.";
    const text = String(await ask(sys, "Aaj: " + ymd() + (sir ? "\n\nSir ki PDF ke points:\n" + sir : "") + (res.length ? "\n\nWeb results:\n" + res.map((r, i) => (i + 1) + ". " + r.title + " (" + r.url + ")\n" + r.text).join("\n\n") : ""), true)).trim();
    const D2 = load(); D2.ca = { date: ymd(), text, sirN, hi: 1 }; save(D2); return text;
  }
  // Mukhiya chat se: exam, yaad dilana, plan. Pehchan sync (free); kaam async. Kuch na mile to null (baat AI tak jaati hai).
  let pendingExam = null;
  const armNative = (id, at, t, b, d) => arm(id, at, t, b, d);
  function chatIntent(txt) {
    const t = String(txt || "").trim(); if (!t || t.length > 300) return null;
    if (pendingExam && Date.now() - pendingExam.t < 600000) {
      if (/^(haan|han|ha|yes|y|jodo|jod do|kar do|theek hai|ok|okay)\b/i.test(t)) { const p = pendingExam; pendingExam = null; return async () => { examNow(p); return "📅 Joda: " + p.n + " · " + p.d + " (" + dayDiff(ymd(), p.d) + " din bache). Mera Din mein plan aur widget par dikhega."; }; }
      if (/^(nahi|na|no|mat)\b/i.test(t)) { pendingExam = null; return async () => "Theek hai, nahi joda. Sahi tareekh pata ho to aise bolo: \"SSC CGL exam 12 March ko hai\"."; }
    }
    if (/yaad\s*dil|remind(er)?\b/i.test(t)) return async () => { const r = remindNow(t, armNative); return r ? "⏰ Set: " + fmtAt(r.at) + (r.daily ? " (roz)" : "") + " — " + r.txt + (r.native ? "" : "\n(Android app mein notification bajegi; yahan app khula ho tab hi.)") : "Samay samajh nahi aaya. Aise likho: \"kal subah 7 baje maths yaad dilana\", \"30 minute baad paani\"."; };
    if (/\b(exam|pariksha)\b|परीक्षा/i.test(t)) {
      const e = parseExam(t);
      if (e) return async () => { examNow(e); return "📅 Exam joda: " + e.n + " · " + e.d + " (" + dayDiff(ymd(), e.d) + " din bache). Mera Din mein plan aur widget par dikhega."; };
      const asks = /\b(kab|date|tareekh|when|kitne din|din bache|bacha|bache)\b/i.test(t);
      if (asks) {
        const D = load(), x = nextExam(D);
        if (x && /\b(mera|meri|mere|kitne din|din bache)\b/i.test(t)) return async () => "📅 " + x.e.n + " mein " + x.d + " din bache (" + x.e.d + ")." + (D.exams.length > 1 ? "\nBaaki: " + D.exams.filter(q => q !== x.e).map(q => q.n + " " + q.d).join(", ") : "");
        const nm = t.replace(/\b(exam|pariksha|kab|hai|hoga|ka|ki|ke|date|tareekh|kya|batao|bata|do|when|is|the|of|mera|meri|mere|ye|wo)\b/gi, " ").replace(/\s+/g, " ").trim();
        if (nm.length >= 2) return async () => {
          const r = await lookupExam(nm);
          if (!r.d) return "🔎 \"" + nm + "\" ki pakki tareekh web par nahi mili." + (r.note ? "\n" + r.note : "") + "\nPata chale to bolo: \"" + nm + " exam 12 March ko hai\".";
          pendingExam = { n: r.n, d: r.d, t: Date.now() };
          return "🔎 Web se: " + r.n + " · " + r.d + " (" + dayDiff(ymd(), r.d) + " din bache)." + (r.note ? "\n" + r.note : "") + "\nSource: " + r.src + "\nOfficial site par ek baar pakka kar lena, tareekh badal sakti hai.\nCalendar mein jodun? \"haan\" ya \"nahi\" likho.";
        };
      }
    }
    if (/\b(aaj ka plan|mera din|aaj ke task|aaj kya padhna)\b/i.test(t)) return async () => {
      const D = load(); rollover(D, ymd()); if (!D.plan) D.plan = makePlan(D, ymd()); save(D);
      return D.plan ? "🗓️ Aaj ka plan:\n" + D.plan.tasks.map(q => (q.st === "haan" ? "✅ " : "• ") + q.s + ": " + q.t + " (" + q.min + " min)").join("\n") + "\n\nCheck-in aur test: Padhai tab, Mera Din." : "Pehle Mera Din mein subject chuno.";
    };
    if (/hafte ka|weekly|is hafte|streak/i.test(t)) return async () => weeklyText(weekly(load(), ymd()));
    if (/current affairs|daily gk|aaj ka gk/i.test(t)) return async () => "📰 Aaj ka current affairs:\n\n" + await caBrief();
    return null;
  }

  // Hafte ka review: pichhle 7 din, sab local (0 API call)
  function weekly(D, today) {
    const from = ymd(new Date(Date.now() - 6 * 864e5)), hs = D.hist.filter(h => h.date >= from);
    let done = 0, total = 0; const sub = {};
    for (const h of hs) for (const t of h.tasks) { total++; const b = sub[t.s] || (sub[t.s] = { d: 0, n: 0 }); b.n++; if (t.st === "haan") { done++; b.d++; } }
    const ts = D.tests.filter(t => t.date >= from), avg = ts.length ? Math.round(ts.reduce((a, t) => a + t.c / Math.max(1, t.total), 0) / ts.length * 100) : null;
    const ranked = Object.entries(sub).filter(([, b]) => b.n >= 2).sort((a, b) => a[1].d / a[1].n - b[1].d / b[1].n);
    return { days: hs.length, done, total, avg, tests: ts.length, streak: D.streak || 0, low: ranked.length ? ranked[0][0] : "", high: ranked.length > 1 ? ranked[ranked.length - 1][0] : "", mist: (D.mist || []).length };
  }
  function weeklyText(w) {
    if (!w.total) return "Abhi is hafte ka hisaab nahi bana. Kuch din plan par chalo, phir yahan dikhega.";
    return "📊 Pichhle 7 din: " + w.done + "/" + w.total + " task hue (" + Math.round(w.done / w.total * 100) + "%)" + (w.streak ? " · 🔥 " + w.streak + " din" : "") + (w.avg !== null ? "\nTest ka average: " + w.avg + "% (" + w.tests + " test)" : "") + (w.high ? "\n💪 Sabse achha: " + w.high : "") + (w.low ? "\n⚠️ Sabse kamzor: " + w.low + " — iske liye kal se zyada samay" : "") + (w.mist ? "\n📝 " + w.mist + " galat sawal dobara poochhe jaayenge" : "");
  }
  // ---------- AI test (4) aur sach-jaanch (5)
  // Test HINDI (Devanagari) mein. Har topic ke saath uska level aur pichhla number jaata hai, taaki sawal ka star usi hisaab se ho.
  const QSYS = "Tum competitive exam ke teacher ho. Agar 'galti ke concept' diye hon: har ek ke liye ek NAYA sawal banao, wahi concept par naye aankde/naam/sthiti ke saath (purana sawal ya uske options dohrana mat), uske JSON mein \"m\": us concept ka number (0 se shuru) do; baaki sawalon mein \"m\" mat do. Test ke sawal, options aur vyakhya (\"e\") shuddh HINDI mein, DEVANAGARI lipi mein likho (Roman/Hinglish bilkul nahi) — Maths, Reasoning, Science sab ke sawal bhi: jaise 'एक वर्ग का क्षेत्रफल 576 वर्ग सेमी है। उसका परिमाप कितना होगा?', ye nahi 'ek varg ka kshetrafal...'. Formula mein √, ², ³, ×, ÷, π, ≤ jaise asli chinh likho (vargmul(), ^, * nahi); variable x, y, a, b theek hain. Sirf 'English' subject ke sawal English mein likho (kyunki wahan bhasha ki jaanch hai), unki vyakhya Hindi mein. Har sawal ke 4 options, sirf ek sahi. Tareekh, aankde, naam pakke hon; pakka na ho to wo sawal mat likho.\n" +
    "Har topic ke saath uska level aur pichhle test ka number diya hai. Level 'Shuru': aasaan, buniyadi concept ya formula ke seedhe sawal. 'Theek': exam ke madhyam star ke. 'Mazboot': kathin, ulajhe, kai step wale. Pichhle test mein kam number aaye hon to us topic ke aasaan/buniyadi hisse poochho; zyada aaye hon to ek star upar.\n" +
    "REASONING/MATHS/LOGIC ke sawal: sirf wahi jinka EK hi pakka sahi jawab ho (series, coding-decoding, blood relation, direction, ranking, odd-one-out, analogy, saaf syllogism, poori jaankari wala seating). Gol mez seating ke har sawal mein \"g\" zaroor do (code isi se jawab jaanchta hai, bina iske sawal hata diya jayega): {\"p\":[\"sab vyaktiyon ke naam\"],\"face\":\"in\" ya \"out\",\"r\":[[\"R\",\"Z\",\"X\",2] (Z, X ke dayen doosra), [\"L\",\"C\",\"Y\",2], [\"opp\",\"A\",\"B\"], [\"adj\",\"A\",\"D\"]],\"ask\":[\"at\",\"X\",\"R\",2] (X ke dayen doosra kaun) ya [\"between\",\"C\",\"B\",\"L\"] (C ke bayen ginne par C aur B ke beech kitne)}. Sirf inhi prakar ki sharton wale seating sawal banao. Aise sawal bilkul mat likho jinke ek se zyada jawab ban sakte hon, jinka jawab nikalna mushkil ho, jaankari adhuri ya aapas mein virodhi ho, ya jinka sahi jawab options mein na ho. Har sawal likhne se pehle khud hal karke jawab pakka karo; shak ho to wo sawal chhod do aur doosra likho. Sawal ginti poori karne ke liye galat/shaky sawal kabhi mat do.\n" +
    "AAKRITI: jin sawalon ko samajhne ke liye chart ya aakriti zaroori ho (Data interpretation, Venn, triangle wala Geometry), unke saath \"f\" do, sirf in prakaron mein:\n" +
    "{\"k\":\"pie\",\"title\":\"\",\"u\":\"%\",\"items\":[{\"l\":\"नाम\",\"v\":25}]} (2 se 8 hisse)\n" +
    "{\"k\":\"bar\" ya \"line\",\"title\":\"\",\"u\":\"\",\"cats\":[\"2019\",\"2020\"],\"series\":[{\"n\":\"नाम\",\"v\":[10,20]}]} (zyada se zyada 3 series, kul bars/points 18 se kam)\n" +
    "{\"k\":\"table\",\"title\":\"\",\"cols\":[\"..\",\"..\"],\"rows\":[[\"..\",\"..\"]]} (6 column, 8 row tak)\n" +
    "{\"k\":\"venn\",\"title\":\"\",\"sets\":[\"A\",\"B\"],\"r\":[sirf A, A aur B dono, sirf B, bahar]} ya 3 set ke liye {\"sets\":[\"A\",\"B\",\"C\"],\"r\":[sirf A, sirf B, sirf C, sirf A-B, sirf B-C, sirf A-C, teeno, bahar]}; jo maloom nahi wo \"?\"\n" +
    "{\"k\":\"tri\",\"pts\":[\"A\",\"B\",\"C\"],\"sides\":[AB, BC, CA ki lambai ya \"\"],\"angles\":[A, B, C ka kon ya \"\"]}\n" +
    "Aakriti ki sab sankhyayen aur naam wahi hon jo sawal mein hain. Jo aakriti in prakaron se nahi ban sakti (non-verbal pattern, circle geometry) uska sawal mat likho. Sawal mein 'aakriti/chitra/chart/graph' ka zikr tabhi karo jab \"f\" bhi do. Jahan aakriti zaroori nahi wahan \"f\" mat do.\n" +
    "Sirf ek JSON array do, aur kuch nahi: [{\"t\":\"topic ka naam bilkul waisa jaisa diya gaya\",\"q\":\"sawal\",\"o\":[\"a\",\"b\",\"c\",\"d\"],\"a\":0,\"e\":\"ek line mein vyakhya\",\"f\":{...sirf zaroorat par}}]. \"a\" sahi option ka number (0 se 3).";

  // ---------- aakriti (chart) ka pakka, surakshit rasta: AI sirf aankde deta hai, drawing hamara code banata hai (AI ka likha SVG kabhi nahi chalta)
  const sN = (x, n) => norm(x).slice(0, n || 24), fN = x => { if (x === null || x === undefined || typeof x === "boolean" || (typeof x === "string" && !x.trim())) return null; const v = Number(x); return Number.isFinite(v) ? v : null; };
  function cleanFig(f) {
    if (!f || typeof f !== "object" || Array.isArray(f)) return null;
    const k = f.k, title = sN(f.title, 60), u = sN(f.u, 8);
    if (k === "pie") {
      const items = (Array.isArray(f.items) ? f.items : []).slice(0, 8).map(i => ({ l: sN(i && i.l, 18), v: fN(i && i.v) })).filter(i => i.v !== null && i.v >= 0);
      return items.length >= 2 && items.some(i => i.v > 0) ? { k, title, u, items } : null;
    }
    if (k === "bar" || k === "line") {
      let cats = Array.isArray(f.cats) ? f.cats.slice(0, 12).map(c => sN(c, 12)) : [], series = Array.isArray(f.series) ? f.series : null;
      if (!series && Array.isArray(f.items)) { cats = f.items.slice(0, 12).map(i => sN(i && i.l, 12)); series = [{ n: "", v: f.items.slice(0, 12).map(i => i && i.v) }]; }
      series = (series || []).slice(0, 3).map(s => ({ n: sN(s && s.n, 16), v: (Array.isArray(s && s.v) ? s.v : []).map(fN) })).filter(s => s.v.length === cats.length && s.v.every(v => v !== null && (k === "line" || v >= 0)));
      return cats.length >= 2 && series.length && cats.length * series.length <= 18 ? { k, title, u, cats, series } : null;
    }
    if (k === "table") {
      const cols = (Array.isArray(f.cols) ? f.cols : []).slice(0, 6).map(c => sN(c, 16)), rows = (Array.isArray(f.rows) ? f.rows : []).slice(0, 8).filter(Array.isArray).map(r => cols.map((_, i) => sN(r[i], 16)));
      return cols.length >= 2 && rows.length ? { k, title, cols, rows } : null;
    }
    if (k === "venn") {
      const sets = (Array.isArray(f.sets) ? f.sets : []).slice(0, 3).map(s => sN(s, 10)), r = (Array.isArray(f.r) ? f.r : []).map(x => sN(x, 8));
      return (sets.length === 2 && r.length === 4) || (sets.length === 3 && r.length === 8) ? { k, title, sets, r } : null;
    }
    if (k === "tri") {
      const g = (a, n, d) => [0, 1, 2].map(i => sN(Array.isArray(a) ? a[i] : "", n) || d[i]);
      return { k, title, pts: g(f.pts, 3, ["A", "B", "C"]), sides: g(f.sides, 10, ["", "", ""]), angles: g(f.angles, 8, ["", "", ""]) };
    }
    return null;
  }
  const E = (t, a, ...kids) => ({ t, a: a || {}, k: kids.flat().filter(x => x !== null && x !== undefined && x !== false), svg: false });
  const SV = (t, a, ...kids) => Object.assign(E(t, a, ...kids), { svg: true });
  const PAL = ["#7a5cf0", "#f59e0b", "#22a06b", "#e5484d", "#2f80ed", "#9b51e0", "#00a3a3", "#8d6e63"];
  const r1 = x => Math.round(x * 10) / 10, cut = (s, n) => s.length > n ? s.slice(0, n - 1) + "…" : s;
  const TXT = "fill:currentColor;font-family:inherit";
  const tx = (x, y, s, o) => SV("text", Object.assign({ x: r1(x), y: r1(y), "text-anchor": "middle", "font-size": 11, style: TXT }, o || {}), String(s));
  function figNode(f) {
    const svg = (h, top, ...kids) => SV("svg", { viewBox: "0 0 320 " + h, width: "100%", role: "img", "aria-label": f.title || "आकृति", style: "max-width:420px;display:block;margin:8px 0" }, f.title ? tx(160, 14, cut(f.title, 48), { "font-weight": 700, "font-size": 12 }) : null, ...kids);
    const top = f.title ? 26 : 8;
    if (f.k === "table") {
      const c = "border:1px solid currentColor;padding:4px 8px;text-align:center;font-size:12px";
      return E("div", { style: "overflow-x:auto;margin:8px 0" }, f.title ? E("div", { style: "font-weight:700;font-size:12px;margin-bottom:4px" }, f.title) : null,
        E("table", { style: "border-collapse:collapse;min-width:60%" }, E("tr", {}, ...f.cols.map(x => E("th", { style: c + ";font-weight:700" }, x))), ...f.rows.map(r => E("tr", {}, ...r.map(x => E("td", { style: c }, x))))));
    }
    if (f.k === "pie") {
      const tot = f.items.reduce((a, i) => a + i.v, 0), cx = 80, cy = top + 78, R = 68; let ang = -Math.PI / 2;
      const sl = f.items.map((it, i) => {
        const col = "fill:" + PAL[i % PAL.length] + ";stroke:#fff;stroke-width:1";
        if (it.v <= 0) return null;
        if (it.v >= tot) return SV("circle", { cx, cy, r: R, style: col });
        const a2 = ang + 2 * Math.PI * it.v / tot, p = a => r1(cx + R * Math.cos(a)) + " " + r1(cy + R * Math.sin(a));
        const d = "M" + cx + " " + cy + " L" + p(ang) + " A" + R + " " + R + " 0 " + (a2 - ang > Math.PI ? 1 : 0) + " 1 " + p(a2) + " Z"; ang = a2;
        return SV("path", { d, style: col });
      });
      const lg = f.items.map((it, i) => SV("g", {}, SV("rect", { x: 168, y: top + 8 + i * 20, width: 10, height: 10, style: "fill:" + PAL[i % PAL.length] }), tx(183, top + 17 + i * 20, cut(it.l, 12) + ": " + it.v + (f.u || ""), { "text-anchor": "start", "font-size": 10.5 })));
      return svg(top + 166, top, ...sl, ...lg);
    }
    if (f.k === "bar" || f.k === "line") {
      const all = f.series.flatMap(s => s.v), hi = Math.max(...all, f.k === "bar" ? 0 : -Infinity), lo = f.k === "line" ? Math.min(...all, 0) : 0, span = (hi - lo) || 1;
      const x0 = 38, x1 = 312, yT = top + 14, yB = yT + 118, W = x1 - x0, y = v => yB - (v - lo) / span * (yB - yT), gw = W / f.cats.length, many = f.series.length > 1;
      const grid = [0, 0.5, 1].map(q => { const v = lo + span * q; return SV("g", {}, SV("line", { x1: x0, x2: x1, y1: r1(y(v)), y2: r1(y(v)), style: "stroke:currentColor;opacity:.2" }), tx(x0 - 4, y(v) + 3, r1(v), { "text-anchor": "end", "font-size": 9 })); });
      const body = [];
      f.series.forEach((s, si) => {
        const col = PAL[si % PAL.length];
        if (f.k === "bar") { const bw = gw * 0.72 / f.series.length; s.v.forEach((v, i) => { const bx = x0 + i * gw + gw * 0.14 + si * bw; body.push(SV("rect", { x: r1(bx), y: r1(Math.min(y(v), y(0))), width: r1(bw), height: r1(Math.abs(y(0) - y(v))), style: "fill:" + col }), tx(bx + bw / 2, Math.min(y(v), y(0)) - 3, v, { "font-size": 8.5 })); }); }
        else { body.push(SV("polyline", { points: s.v.map((v, i) => r1(x0 + gw * (i + 0.5)) + "," + r1(y(v))).join(" "), style: "fill:none;stroke:" + col + ";stroke-width:2" })); s.v.forEach((v, i) => body.push(SV("circle", { cx: r1(x0 + gw * (i + 0.5)), cy: r1(y(v)), r: 3, style: "fill:" + col }), tx(x0 + gw * (i + 0.5), y(v) - 6, v, { "font-size": 8.5 }))); }
      });
      const cl = f.cats.map((c, i) => tx(x0 + gw * (i + 0.5), yB + 14, cut(c, 8), { "font-size": 9.5 }));
      const lg = many || f.series[0].n ? f.series.map((s, i) => SV("g", {}, SV("rect", { x: 40 + i * 90, y: yB + 24, width: 9, height: 9, style: "fill:" + PAL[i % PAL.length] }), tx(53 + i * 90, yB + 32, cut(s.n, 12), { "text-anchor": "start", "font-size": 10 }))) : [];
      return svg(yB + 40, top, ...grid, ...body, ...cl, ...lg, f.u ? tx(x0, yT - 4, f.u, { "text-anchor": "start", "font-size": 9 }) : null);
    }
    if (f.k === "venn") {
      const three = f.sets.length === 3, H = top + (three ? 200 : 170), ty = top - 8;
      const cs = three ? [[125, ty + 90], [195, ty + 90], [160, ty + 146]] : [[118, ty + 92], [202, ty + 92]], R = three ? 55 : 62;
      const pos = three ? [[98, ty + 78], [222, ty + 78], [160, ty + 170], [160, ty + 64], [195, ty + 122], [125, ty + 122], [160, ty + 104]] : [[88, ty + 96], [160, ty + 96], [232, ty + 96]];
      const lab = three ? [[84, ty + 24], [236, ty + 24], [232, ty + 176]] : [[96, ty + 20], [224, ty + 20]];
      return svg(H, top, SV("rect", { x: 6, y: ty + 4, width: 308, height: H - ty - 10, style: "fill:none;stroke:currentColor;opacity:.4" }),
        ...cs.map((c, i) => SV("circle", { cx: c[0], cy: c[1], r: R, style: "fill:" + PAL[i] + ";fill-opacity:.18;stroke:" + PAL[i] + ";stroke-width:1.5" })),
        ...f.sets.map((s, i) => tx(lab[i][0], lab[i][1], s, { "font-weight": 700 })),
        ...pos.slice(0, f.r.length - 1).map((p, i) => tx(p[0], p[1] + 4, f.r[i], { "font-size": 12 })),
        tx(302, H - 14, f.r[f.r.length - 1], { "text-anchor": "end", "font-size": 12 }));
    }
    // tri
    const P = [[50, top + 132], [270, top + 132], [130, top + 14]], mid = (a, b) => [(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2];
    return svg(top + 162, top, SV("polygon", { points: P.map(p => p.join(",")).join(" "), style: "fill:none;stroke:currentColor;stroke-width:2" }),
      tx(P[0][0] - 12, P[0][1] + 14, f.pts[0], { "font-weight": 700 }), tx(P[1][0] + 12, P[1][1] + 14, f.pts[1], { "font-weight": 700 }), tx(P[2][0], P[2][1] - 6, f.pts[2], { "font-weight": 700 }),
      f.sides[0] ? tx(mid(0, 1)[0], mid(0, 1)[1] + 15, f.sides[0]) : null, f.sides[1] ? tx(mid(1, 2)[0] + 8, mid(1, 2)[1], f.sides[1], { "text-anchor": "start" }) : null, f.sides[2] ? tx(mid(2, 0)[0] - 8, mid(2, 0)[1], f.sides[2], { "text-anchor": "end" }) : null,
      f.angles[0] ? tx(P[0][0] + 30, P[0][1] - 6, f.angles[0], { "font-size": 10 }) : null, f.angles[1] ? tx(P[1][0] - 30, P[1][1] - 6, f.angles[1], { "font-size": 10 }) : null, f.angles[2] ? tx(P[2][0], P[2][1] + 30, f.angles[2], { "font-size": 10 }) : null);
  }
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const figStr = n => typeof n === "string" ? esc(n) : "<" + n.t + Object.entries(n.a).map(([k, v]) => " " + k + '="' + esc(v) + '"').join("") + ">" + n.k.map(figStr).join("") + "</" + n.t + ">";
  function figDom(n) {
    if (typeof n === "string") return document.createTextNode(n);
    const e = n.svg || n.t === "svg" ? document.createElementNS("http://www.w3.org/2000/svg", n.t) : document.createElement(n.t);
    for (const [k, v] of Object.entries(n.a)) e.setAttribute(k, String(v));
    for (const c of n.k) e.append(figDom(c));
    return e;
  }
  // sawal mein "chart/aakriti" ka zikr ho par aakriti na ho: wo sawal bekaar hai, hata do
  const FIG_WORD = /(?:दी गई|दिए गए|दिये गए|दिये गये|उपरोक्त|निम्न|नीचे)\s*(?:आकृति|चित्र|आरेख|चार्ट|ग्राफ|तालिका)|पाई\s*चार्ट|बार\s*ग्राफ|वेन\s*आरेख|(?:आकृति|चित्र|आरेख|चार्ट|ग्राफ|तालिका)\s*में|\b(?:figure|chart|graph|diagram)\b/i;
  function parseQs(raw, topics, nm) {
    const s = String(raw || ""), a = s.indexOf("["), b = s.lastIndexOf("]"); let arr = [];
    if (a >= 0 && b > a) { try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { arr = []; } }
    return (Array.isArray(arr) ? arr : []).map(x => ({ mi: Number.isInteger(x && x.m) && x.m >= 0 && x.m < (nm || 0) ? x.m : -1, t: topics.includes(x && x.t) ? x.t : topics[0], q: String((x && x.q) || "").slice(0, 500), o: Array.isArray(x && x.o) ? x.o.map(v => String(v).slice(0, 160)).slice(0, 4) : [], a: Number.isInteger(x && x.a) ? x.a : -1, e: String((x && x.e) || "").slice(0, 300), f: cleanFig(x && x.f), ...(x && x.g && typeof x.g === "object" ? { g: x.g } : {}), x: String((x && x.x) || "").slice(0, 120) }))
      .filter(x => x.q && x.o.length === 4 && x.a >= 0 && x.a < 4 && (x.f || !FIG_WORD.test(x.q))).slice(0, 32);
  }
  // test ke baad: kamzor topic badhao, mazboot ghatao (6); "haan" bola par test mein kamzor = shayad padha nahi (5)
  function grade(D, qs, picks, plan) {
    const by = {}; let c = 0;
    qs.forEach((q, i) => { const b = by[q.t] || (by[q.t] = { c: 0, t: 0 }); b.t++; if (picks[i] === q.a) { b.c++; c++; } });
    D.lvl = D.lvl || {}; D.tlast = D.tlast || {}; const up = [];
    for (const [t, b] of Object.entries(by)) {
      const acc = b.c / b.t;
      if (acc < 0.5) D.weak[t] = (D.weak[t] || 0) + 2; else if (acc >= 0.8) D.weak[t] = Math.max(0, (D.weak[t] || 0) - 1);
      // level: 2+ sawal aaye hon tabhi badlo (ek sawal se level nahi hilta). 80%+ -> ek level upar, 50% se kam -> ek neeche
      const from = lvl(D, t); let to = from;
      if (b.t >= 2) { if (acc >= 0.8) to = Math.min(2, from + 1); else if (acc < 0.5) to = Math.max(0, from - 1); }
      D.lvl[t] = to; D.tlast[t] = { c: b.c, t: b.t, date: ymd() };
      if (to !== from) up.push({ t, from, to });
    }
    D.mist = D.mist || [];
    qs.forEach((q, i) => {            // galti ki copy: galat sawal yaad rakho. Uska naya roop (q.mk = purane sawal ka text) sahi hone par bhi wahi galti gini jaati hai; 2 baar sahi to hata do
      const k = D.mist.findIndex(m => m.q === (q.mk || q.q));
      if (k >= 0) { D.mist[k].sh = ymd(); if (q.same) D.mist[k].same = 1; }
      if (picks[i] === q.a) { if (k >= 0) { D.mist[k].ok = (D.mist[k].ok || 0) + 1; if (D.mist[k].ok >= 2) D.mist.splice(k, 1); } }
      else if (k >= 0) D.mist[k].ok = 0; else D.mist.push({ t: q.t, q: q.q, o: q.o, a: q.a, e: q.e, f: q.f || null, ok: 0, d: ymd(), ...(q.img ? { img: q.id } : {}) });
    });
    D.mist = D.mist.slice(-40);
    const flags = [];
    for (const t of (plan ? plan.tasks : [])) {
      const b = by[t.t]; if (!b) continue; const acc = b.c / b.t;
      if (t.st === "haan" && acc < 0.5) flags.push({ t: t.t, k: "kam", m: t.t + ": aapne \"hua\" bola par test mein " + b.c + "/" + b.t + ". Dobara dekhna padega, kal phir aayega." });
      else if (t.st === "nahi" && acc >= 0.8) flags.push({ t: t.t, k: "ok", m: t.t + ": \"nahi\" bola par test mein " + b.c + "/" + b.t + " sahi. Ye topic aapko pehle se aata hai." });
      else if (t.st === "haan" && acc >= 0.8) flags.push({ t: t.t, k: "pakka", m: t.t + ": pakka hua (" + b.c + "/" + b.t + ")." });
    }
    for (const f of flags) if (f.k === "kam") { const t = plan.tasks.find(x => x.t === f.t); if (t) { delete D.done[f.t]; D.weak[f.t] = (D.weak[f.t] || 0) + 1; } }
    return { c, total: qs.length, by, flags, up };
  }

  // ---------- test: jitne chaho utne, har topic ke 10/15/20 sawal, performance ke hisaab se aasaan -> kathin, har sawal ki alag jaanch
  const PER = [10, 15, 20], DIFF = ["auto", "0", "1", "2"];
  const LVN = ["Aasaan", "Madhyam", "Kathin"];   // naam wahi; asli star CGL (Tier-1/2) ke hisaab se upar uthaya gaya hai
  // Maths/Reasoning/English/Hindi: Aasaan = CGL ka madhyam, Madhyam = kathin, Kathin = ati-kathin (CGL Mains se bhi upar). GK/GS kamzor hai: wahan ek pagdandi neeche
  const LVHARD = ["CGL STAR: 20% aasaan, 60% madhyam (exam jaisa), 20% kathin. Seedhe sawal bahut kam, zyadatar 2-3 step wale", "CGL KATHIN STAR: 20% madhyam, 60% kathin, 20% ati-kathin. Kai concept milaye hue, shortcut jaanne wale ke liye hi jaldi hal hone wale, tricky options", "ATI-KATHIN (CGL Mains/Tier-2 se bhi upar): 20% kathin, 80% ati-kathin. Lambe, 4-5 step, kai concept jode hue, chaalbaaz options, time-pressure wale. Phir bhi har sawal ka EK pakka sahi jawab hona chahiye"];
  const LVGK = ["70% aasaan, 30% madhyam: buniyadi tathya, seedhe sawal, ek-ek line ka", "20% aasaan, 60% madhyam, 20% kathin: exam jaisa", "20% madhyam, 80% kathin: milte-julte option, do-teen tathya jode hue"];
  const LVHINT = { hint: (subj, L) => (subj === "GK/GS" ? LVGK : LVHARD)[L] };
  function testCfg(D) { const c = D.tcfg || {}; return { src: c.src === "syl" ? "syl" : "today", k: clamp(Math.round(+c.k) || 3, 1, 6), per: PER.includes(+c.per) ? +c.per : 15, diff: DIFF.includes(String(c.diff)) ? String(c.diff) : "auto" }; }
  const testLvl = (D, t, cfg) => cfg.diff === "auto" ? lvl(D, t) : +cfg.diff;
  // test ke topic: kam level, zyada kamzor, bahut din se na hua pehle (isi se har test alag topic ghumata hai)
  function pickTopics(D, cfg) {
    let pool = [];
    if (cfg.src === "today") { const tk = D.plan ? D.plan.tasks : [], dn = tk.filter(t => t.st === "haan" || t.st === "aadha"); pool = (dn.length ? dn : tk).map(t => ({ s: t.s, t: t.t })); }
    else for (const s of subjectsOf(D)) for (const t of bank(D, s.n)) pool.push({ s: s.n, t });
    const seen = new Set(); pool = pool.filter(x => !seen.has(x.t) && seen.add(x.t));
    pool.sort((a, b) => (lvl(D, a.t) - lvl(D, b.t)) || ((D.weak[b.t] || 0) - (D.weak[a.t] || 0)) || String((D.tlast[a.t] || {}).date || "").localeCompare(String((D.tlast[b.t] || {}).date || "")) || Math.random() - 0.5);
    return pool.slice(0, cfg.k);
  }
  // Hindi (Devanagari) sawal? Roman (Hinglish) mein likha ho to Latin akshar zyada honge. English subject ko chhoot.
  // 360° revision: ek sawal ke bahane poora topic. Kam API call: galat sawal ek saath, ya ek sawal alag se
  const RSYS = "Tum competitive exam ke senior teacher ho. GOL MEZ: kendr ki or muh ho to DAYAAN = ghadi ki ulti disha, BAYAAN = ghadi ki disha; bahar muh ho to ulta. Neeche test ke sawal hain (sahi jawab aur vidyarthi ne jo chuna wo diya hai). Har sawal ka 360° revision likho taaki is topic par aage koi bhi sawal aaye to vidyarthi kar sake. Sab shuddh Hindi (Devanagari) mein; English naam/formula/aankde jaise ke taise. Har sawal ke liye JSON object: {\"n\":sawal ka number,\"c\":\"concept: ye topic kya hai, 3-4 line mein saaf samjhao\",\"w\":[\"option 1 par 1 line: sahi kyun/galat kyun\",\"option 2…\",\"option 3…\",\"option 4…\"],\"f\":[\"isi topic ke 3-5 judne wale zaroori tathya jo exam mein aa sakte hain\"],\"t\":\"yaad rakhne ki ek chhoti trick ya sutra\",\"g\":\"vidyarthi ne galat chuna to uski galti ki wajah ek line mein (sahi chuna to khaali)\",\"v\":[\"isi concept par exam mein aane wale 2 alag tarah ke sawal (sirf sawal, jawab ke saath ek line mein)\"]}. Sirf pakki, sahi jaankari likho; kisi tathya par bharosa na ho to use mat likho. Sirf ek JSON array do, har n ke liye ek.";
  function parseRev(raw, nmax) {
    const s = String(raw || ""), a = s.indexOf("["), b = s.lastIndexOf("]"); let arr = [];
    if (a >= 0 && b > a) { try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { arr = []; } }
    const out = {}, L = (v, n, m) => (Array.isArray(v) ? v : []).slice(0, n).map(x => norm(x).slice(0, m)).filter(Boolean);
    for (const x of Array.isArray(arr) ? arr : []) {
      if (!x || !Number.isInteger(x.n) || x.n < 0 || x.n >= nmax) continue;
      const r = { c: norm(x.c).slice(0, 700), w: L(x.w, 4, 220), f: L(x.f, 6, 260), t: norm(x.t).slice(0, 220), g: norm(x.g).slice(0, 220), v: L(x.v, 3, 300) };
      if (r.c || r.f.length) out[x.n] = r;
    }
    return out;
  }
  function revText(qs, picks, idxs) { return idxs.map(i => { const q = qs[i]; return "Sawal " + i + " (topic: " + q.t + "): " + q.q + "\nOptions: " + q.o.map((o, k) => k + ") " + o).join(" | ") + "\nSahi: " + q.a + ") " + q.o[q.a] + "\nVidyarthi ne chuna: " + (picks[i] === undefined || picks[i] < 0 ? "kuch nahi" : picks[i] + ") " + q.o[picks[i]]); }).join("\n\n"); }
  // Web (Tavily) se jaanch: jawab, concept aur har tathya. Ek sawal = ek search, saare sawal = ek AI call
  const CSYS = "Tum tathya-jaanchne wale ho. Har sawal ke saath 'Web results' diye hain. Sirf unhi results ke aadhar par jaancho (apni yaaddasht se nahi). Har sawal ke liye JSON object: {\"n\":sawal ka number,\"a\":\"ok\" agar diya gaya sahi jawab results se milta hai, \"galat\" agar results saaf kehte hain ki jawab alag hai, \"na\" agar results se pakka nahi,\"fix\":\"a galat ho to results ke hisaab se sahi jawab (chhota), warna khaali\",\"c\":\"ok/galat/na concept ke baare mein\",\"f\":[\"ok/galat/na har diye gaye tathya ke liye, usi kram mein\"],\"fx\":[\"jo tathya galat ho uski jagah sahi tathya (results se), warna khaali string; f ki lambai jitna\"],\"s\":[jin results ke number se jaancha, jaise 1,3]}. 'galat' tabhi likho jab results saaf virodh karein; sirf results mein na milne par 'na' likho. Sab Hindi (Devanagari) mein. Sirf ek JSON array do.";
  function parseChk(raw, nmax) {
    const s = String(raw || ""), a = s.indexOf("["), b = s.lastIndexOf("]"); let arr = [];
    if (a >= 0 && b > a) { try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { arr = []; } }
    const st = v => (v === "ok" || v === "galat" ? v : "na"), out = {};
    for (const x of Array.isArray(arr) ? arr : []) {
      if (!x || !Number.isInteger(x.n) || x.n < 0 || x.n >= nmax) continue;
      out[x.n] = { a: st(x.a), fix: norm(x.fix).slice(0, 200), c: st(x.c), f: (Array.isArray(x.f) ? x.f : []).slice(0, 6).map(st), fx: (Array.isArray(x.fx) ? x.fx : []).slice(0, 6).map(v => norm(v).slice(0, 260)), s: (Array.isArray(x.s) ? x.s : []).filter(Number.isInteger).slice(0, 4) };
    }
    return out;
  }
  function chkText(qs, rv, res, idxs) {
    return idxs.map(i => { const q = qs[i], r = rv[i] || { f: [] }; return "Sawal " + i + ": " + q.q + "\nDiya gaya sahi jawab: " + q.o[q.a] + "\nConcept: " + (r.c || "-") + "\nTathya:\n" + (r.f || []).map((x, k) => k + ". " + x).join("\n") + "\nWeb results:\n" + ((res[i] || []).map((x, k) => (k + 1) + ". " + x.title + " (" + x.url + ")\n" + x.text.slice(0, 600)).join("\n\n") || "(koi result nahi)"); }).join("\n\n=====\n\n");
  }
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  const isHi = q => { const t = String(q && q.q || ""), dv = (t.match(/[\u0900-\u097F]/g) || []).length, la = (t.match(/[A-Za-z]/g) || []).length; return dv >= 8 && dv >= la * 1.2; };
  const HSYS = "Neeche JSON mein sawal Hinglish/Roman ya English mein hain. Har sawal ko shuddh Hindi (Devanagari) mein likho: sawal (q), options (o), vyakhya (e). Jawab ka number (a), aankde, aur sawal ka matlab bilkul wahi rahe. Formula mein √, ², ×, ÷, π likho. Wahi JSON array wapas do, wahi keys.";
  const VSYS = "Tum sawal jaanchne wale ho." + " GOL MEZ: kendr ki or muh ho to kisi ka DAYAAN = ghadi ki ULTI disha, BAYAAN = ghadi ki disha; bahar ki or muh ho to iska ulta. " + "Har sawal ko khud hal karo (tumhe sahi jawab nahi diya gaya). Pehle \"s\" mein charan-dar-charan chhota hal likho (series/pattern mein HAR pad par niyam lagakar dikhao), uske BAAD jawab tay karo. Har sawal ke liye batao: a = tumhare hisaab se sahi option (0 se 3), ok = true sirf tab jab sawal poora aur saaf ho aur options mein EK hi option pakka sahi ho. ok = false jab: ek se zyada option sahi ban sakte hain, jawab nikalna mushkil/sambhav nahi, jaankari adhuri ya virodhi hai, ya sahi jawab options mein hai hi nahi. Sirf ek JSON array do: [{\"n\":0,\"s\":\"hal\",\"a\":2,\"ok\":true}]. Har n ke liye ek entry.";
  function parseVerdict(raw) {
    const s = String(raw || ""), a = s.indexOf("["), b = s.lastIndexOf("]"); let arr = null;
    if (a >= 0 && b > a) { try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { arr = null; } }
    if (!Array.isArray(arr)) return null;
    const v = {}; for (const x of arr) if (x && Number.isInteger(x.n)) v[x.n] = { a: Number.isInteger(x.a) ? x.a : -1, ok: x.ok === true };
    return Object.keys(v).length ? v : null;
  }
  // jaanch ka nateeja: jinka jawab judta nahi ya jo ek se zyada jawab wale hain, hata do. Jis sawal ka nateeja nahi aaya wo rakho.
  function applyVerdict(qs, v) { if (!v) return { keep: qs, drop: 0, checked: 0 }; const keep = qs.filter((q, i) => !v[i] || (v[i].ok && v[i].a === q.a)); return { keep, drop: qs.length - keep.length, checked: qs.filter((_, i) => v[i]).length }; }
  const verifyText = qs => qs.map((q, i) => i + ". " + q.q + (q.f ? " [Aakriti ka data: " + JSON.stringify(q.f) + "]" : "") + "\n" + q.o.map((o, j) => "   (" + j + ") " + o).join("\n")).join("\n");

  // gol mez wali seating: code khud saari baithakein aazmata hai. Har sahi baithak mein ek hi jawab aaye aur wahi key ho, tabhi sawal sahi
  const HIN = ["शून्य", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात"];
  function seatOk(q) {
    const g = q.g || {}, P = Array.isArray(g.p) ? g.p.map(String) : [], n = P.length, rules = Array.isArray(g.r) ? g.r : [], ask = Array.isArray(g.ask) ? g.ask : [];
    if (n < 4 || n > 8 || new Set(P).size !== n || !rules.length) return false;
    const dir = d => (d === "R" ? 1 : -1) * (g.face === "out" ? -1 : 1), mod = v => ((v % n) + n) % n, at = {};
    const holds = ([t, a, b, k]) => { const d = mod(at[a] - at[b]); return t === "R" || t === "L" ? d === mod(dir(t) * k) : t === "opp" ? 2 * d === n : t === "adj" ? d === 1 || d === n - 1 : false; };
    if (!rules.every(r => Array.isArray(r) && ["R", "L", "opp", "adj"].includes(r[0]) && P.includes(r[1]) && P.includes(r[2]) && (!/^[RL]$/.test(r[0]) || Number.isInteger(r[3])))) return false;
    const answers = new Set(), seat = i => P.find(x => at[x] === mod(i));
    const answer = () => {
      const [t, a, b, c] = ask;
      if (t === "at" && P.includes(a) && /^[RL]$/.test(b) && Number.isInteger(c)) return seat(at[a] + dir(b) * c);
      if (t === "between" && P.includes(a) && P.includes(b) && /^[RL]$/.test(c)) return String(mod((at[b] - at[a]) * dir(c)) - 1);
      return null;
    };
    const place = (i, free) => {
      if (i === n) { if (rules.every(holds)) answers.add(answer()); return; }
      for (const s of free) { at[P[i]] = s; place(i + 1, free.filter(x => x !== s)); }
    };
    at[P[0]] = 0; place(1, Array.from({ length: n - 1 }, (_, i) => i + 1));
    const [got] = answers, opt = String(q.o[q.a]).trim();
    if (answers.size !== 1 || got === null) return false;
    return ask[0] === "between" ? opt === got || opt === HIN[+got] || opt === HIN[+got].replace("पांच", "पाँच") || new RegExp("^" + got + "\\s").test(opt) : opt === got;
  }
  // code se jaanch: series ka niyam, aur maths ka sutra "x". Saaf mel na khaye to sawal hatao
  function codeOk(q) {
    if (q.g || (/गोल|वृत्ताकार|circular|round table/i.test(q.q) && /बैठ|sit/i.test(q.q))) return seatOk(q);
    const num = v => { const m = String(v).replace(/,/g, "").match(/-?\d+(\.\d+)?/g); return m && m.length === 1 ? +m[0] : null; }, got = num(q.o[q.a]);
    if (got === null) return true;
    const B = window.mmBank, C = window.mmChapter, s = B ? B.seriesNext(q.q) : null;
    if (s !== null && Math.abs(s - got) > 1e-6) return false;
    const v = C && q.x ? C.calc(q.x) : NaN;
    return isNaN(v) || Math.abs(v - got) <= 0.006 * Math.max(1, Math.abs(got));
  }
  const RAIL = /rrb|ntpc|group\s?d|railway|रेलवे/i;
  // ---------- screen
  function card(k) {
    const { h, btn, toast } = k;
    let D = load(), qz = null;                       // qz: chal raha test
    // test har badlav par phone mein save: app band ho jaye to bhi wahin se shuru. "Chhodo"/"Band karo" par hi hatta hai
    const QK = "mm-qz";
    function keepTest() {
      try {
        if (!qz) return localStorage.removeItem(QK);
        if (qz.qs) localStorage.setItem(QK, JSON.stringify(Object.assign({}, qz, { rvBusy: false, rvStep: "", saved: Date.now(), qs: qz.qs.map(q => q.img ? Object.assign({}, q, { img: "data:," }) : q) })));   // chitra bank mein hai, yahan sirf id
      } catch (e) { /* jagah nahi */ }
    }
    try { const s = JSON.parse(localStorage.getItem(QK) || "null"); if (s && Array.isArray(s.qs) && s.qs.length && s.picks && Date.now() - (s.saved || 0) < 3 * 864e5) qz = s; } catch (e) { /* kharab data */ }
    const unfinished = !!(qz && !qz.res);
    async function loadPics() {
      if (!qz || !window.mmBank) return;
      const need = qz.qs.filter(q => q.img === "data:,"); if (!need.length) return;
      for (const q of need) { const p = await window.mmBank.image(q.id); if (p) q.img = p; }
      draw();
    }
    const box = h("details", { class: "acc js-din" }), body = h("div", { class: "acc-body" });
    box.append(h("summary", { text: "🗓️ Mera Din" }), body);
    const today = () => ymd();
    const inp = "width:100%;padding:9px;border-radius:12px;border:1px solid var(--line,#ddd);background:var(--bg,#fff);color:inherit;font:inherit";

    // Home screen widget par dabaye "Hua" ticks lo (naye din ke rollover se PEHLE, warna kal ka tick kho jayega)
    function applyMarks() {
      if (typeof Android === "undefined" || !Android || typeof Android.dinMarks !== "function") return;
      let m = []; try { m = JSON.parse(Android.dinMarks() || "[]"); } catch (e) { return; }
      let ch = false;
      for (const x of m) { const t = D.plan && D.plan.date === x.date ? D.plan.tasks.find(q => q.id === x.id) : null; if (t && t.st !== "haan") { t.st = "haan"; ch = true; } }
      if (ch) save(D);
    }
    // Home screen widget ke liye chhota snapshot (aaj ke 5 task, ginti, exam ke din). Sirf is phone par.
    function pushWidget() {
      if (typeof Android === "undefined" || !Android || typeof Android.dinSnapshot !== "function") return;
      const x = nextExam(D), p = D.plan;
      try { Android.dinSnapshot(JSON.stringify({ date: today(), exam: x ? x.e.n : "", days: x ? x.d : -1, exams: D.exams.map(e => ({ n: e.n, d: dayDiff(ymd(), e.d) })).filter(e => e.d >= 0).sort((a, b) => a.d - b.d).slice(0, 3), rem: D.rem.filter(r => r.daily || r.at > Date.now()).sort((a, b) => a.at - b.at).slice(0, 3).map(r => ({ t: r.txt.slice(0, 40), at: r.at, d: !!r.daily })), done: doneCount(), total: p ? p.tasks.length : 0, tasks: (p ? p.tasks : []).slice(0, 5).map(t => ({ id: t.id, s: t.s, t: t.t, st: t.st })) })); } catch (e) { /* purana app */ }
    }
    const qImg = q => {                                          // dabane par bada, dobara dabane par chhota
      if (!q.img) return null;
      const im = h("img", { src: q.img, alt: "सवाल का चित्र", style: "display:block;width:100%;border-radius:8px;background:#fff" });
      im.onclick = () => { im.style.width = im.style.width === "100%" ? "230%" : "100%"; };
      return h("div", { style: "overflow-x:auto;margin:8px 0;max-width:560px" }, im);
    };
    const qLabel = q => q.img ? "📷 चित्र वाला सवाल (बड़ा करने को चित्र दबाओ)" : q.q;
    function ensureDay() { applyMarks(); const t = today(); if (retire(D, t)) { save(D); toast("🎓 Exam ho gaya: poora hisaab hata diya, bas nichod rakha."); } if (rollover(D, t)) save(D); if (!D.plan) { D.plan = makePlan(D, t); if (D.plan) save(D); } armDaily(D); }
    const doneCount = () => D.plan ? D.plan.tasks.filter(t => t.st === "haan").length : 0;
    function setSt(t, st) { t.st = t.st === st ? "" : st; save(D); draw(); }

    function head() {
      const x = nextExam(D), m = mode(D), n = D.plan ? D.plan.tasks.length : 0;
      return h("div", { class: "js-card" },
        h("h3", { text: x ? "⏳ " + x.e.n + ": " + (x.d === 0 ? "aaj!" : x.d + " din bache") : "⏳ Exam ki tareekh daalo" }),
        h("p", { class: "hint", text: m.l }),
        h("details", {}, h("summary", { text: "📊 Is hafte ka review" }), h("p", { class: "hint", style: "white-space:pre-wrap", text: weeklyText(weekly(D, today())) })),
        n ? h("p", { text: "Aaj: " + doneCount() + "/" + n + " task hue" + (D.streak ? " · 🔥 " + D.streak + " din" : "") }) : null);
    }
    function planBox() {
      const p = D.plan, w = h("div", { class: "js-card" }, h("h3", { text: "🌅 Aaj ka plan" }));
      if (!p) { w.append(h("p", { class: "hint", text: "Neeche \"Settings\" mein kam se kam ek subject chuno." })); return w; }
      const hour = new Date().getHours(), late = hour >= parseInt(D.tChk, 10);
      if (late && p.tasks.some(t => !t.st)) w.append(h("p", { class: "ban", text: "🌙 Shaam ka check-in: har task par batao, phir test do." }));
      for (const t of p.tasks) {
        const b = (st, l) => btn(l, t.st === st ? "main" : "ghost", () => setSt(t, st), { "aria-pressed": String(t.st === st) });
        w.append(h("div", { class: "js-item", style: "display:block" },
          h("b", { text: t.s + ": " + t.t }), h("div", { class: "hint", text: t.min + " min · " + t.q + " sawal" + (t.rev ? " · 🔁 revision" : "") + (t.carried ? " · ↪️ kal se bacha" : "") }),
          h("div", { class: "js-bar" }, b("haan", "✅ Hua"), b("aadha", "🟡 Aadha"), b("nahi", "❌ Nahi"), window.mmStudy && window.mmStudy.wantsMap(t.s, t.t) ? btn("🗺️ Map", "ghost", () => window.mmStudy.openFor(t.t)) : null)));
      }
      w.append(h("div", { class: "js-bar" },
        btn("🔄 Naya plan", "ghost", () => { const keep = D.plan.tasks.filter(t => t.st); if (keep.length && !confirm("Kuch task mark ho chuke hain. Phir bhi naya plan?")) return; D.plan = makePlan(D, today()); save(D); draw(); }),
        btn("➕ Apna task", "ghost", () => { const s = prompt("Subject (jaise Maths):", D.subs[0] ? D.subs[0].n : ""); const t = s && prompt("Topic:"); if (s && t) { D.plan.tasks.push({ id: "m" + Date.now(), s: s.slice(0, 20), t: t.slice(0, 60), min: 30, q: 10, st: "", tries: 0 }); save(D); draw(); } })));
      const wk = Object.entries(D.weak).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
      w.append(h("p", { class: "hint", text: "Kal ke liye: " + (wk.length ? "kamzor topic pehle: " + wk.join(", ") : "abhi koi khaas kamzor topic nahi") + (D.plan.tasks.some(t => t.st !== "haan") ? " · adhoore kaam kal aayenge." : ".") }));
      return w;
    }
    function testBox() {
      const w = h("div", { class: "js-card js-testcard" }, h("h3", { text: "📝 Test (jitne chaho utne)" }));
      if (qz && qz.res) {
        const r = qz.res;
        const pct = Math.round(100 * r.c / Math.max(1, r.total)), miss = qz.qs.filter((_, i) => qz.picks[i] === undefined).length;
        const cell = (n, l, c) => h("div", { style: "flex:1;text-align:center" }, h("div", { style: "font-size:22px;font-weight:700;color:" + c, text: String(n) }), h("div", { class: "hint", text: l }));
        const sc = h("div", { class: "mm-score", style: "border:2px solid #4f46e5;border-radius:14px;padding:12px;margin:8px 0;scroll-margin-top:90px" },
          h("div", { style: "text-align:center;font-weight:700", text: "🏆 Score Card · Test #" + qz.n }),
          h("div", { style: "text-align:center;font-size:40px;font-weight:800", text: r.c + " / " + r.total }),
          h("div", { style: "text-align:center", text: pct + "% · " + (pct >= 80 ? "💪 बहुत बढ़िया" : pct >= 50 ? "🙂 ठीक है" : "⚠️ और मेहनत चाहिए") }),
          h("div", { style: "display:flex;gap:8px;margin-top:8px" }, cell(r.c, "सही", "#15803d"), cell(r.total - r.c - miss, "गलत", "#c00"), cell(miss, "छोड़े", "#b45309")));
        w.append(sc);
        if (qz.showScore) { qz.showScore = false; setTimeout(() => { if (sc.scrollIntoView) sc.scrollIntoView({ block: "start", behavior: "smooth" }); }, 50); }   // जमा करते ही card सामने
        for (const [t, b] of Object.entries(r.by)) w.append(h("div", { class: "hint", text: (b.c / b.t >= 0.8 ? "💪 " : b.c / b.t < 0.5 ? "⚠️ " : "🙂 ") + t + ": " + b.c + "/" + b.t + " · ab level " + LV[lvl(D, t)] }));
        for (const u of (r.up || [])) w.append(h("p", { class: "hint", text: (u.to > u.from ? "📈 " : "📉 ") + u.t + ": " + LV[u.from] + " → " + LV[u.to] + " (agla test " + (u.to > u.from ? "thoda kathin" : "thoda aasaan") + ")" }));
        for (const f of r.flags) w.append(h("p", { class: f.k === "kam" ? "ban danger" : "hint", text: (f.k === "kam" ? "🔎 " : f.k === "ok" ? "👍 " : "✅ ") + f.m }));
        qz.rv = qz.rv || {};
        const nWrong = qz.qs.filter((q, i) => qz.picks[i] !== q.a && !q.img).length;
        async function reviseGo(idxs) {
          const need_ = idxs.filter(i => !qz.rv[i] && !qz.qs[i].img); if (!need_.length) return;
          if (typeof ask !== "function" || (typeof hasAnyAiKey === "function" && !hasAnyAiKey())) { toast("Settings mein ek AI key daalo."); return; }
          qz.rvBusy = true; qz.rvMsg = ""; draw();
          try {
            for (let k = 0; k < need_.length; k += 8) {                  // ek call mein 8 tak
              const part = need_.slice(k, k + 8), got = parseRev(await ask(RSYS, revText(qz.qs, qz.picks, part) + "\n\nSirf JSON array.", true), qz.qs.length);
              for (const i of part) if (got[i]) qz.rv[i] = got[i];
            }
            if (need_.some(i => !qz.rv[i])) qz.rvMsg = "⚠️ Kuch sawalon ka revision nahi aaya. Dobara dabao.";
            const done_ = need_.filter(i => qz.rv[i]);
            if (done_.length && typeof tavilyResults === "function") {   // web se tathya jaanch
              qz.rvMsg = ""; qz.rvStep = "🌐 Web se tathya jaanch rahe hain…"; draw();
              const res = {}; let sErr = "";
              for (let k = 0; k < done_.length; k += 3) await Promise.all(done_.slice(k, k + 3).map(async i => { try { res[i] = await tavilyResults(qz.qs[i].q + " " + qz.qs[i].o[qz.qs[i].a], 4); } catch (e) { sErr = e.message || "search nahi chala"; } }));
              if (!Object.keys(res).length) qz.rvMsg = "ℹ️ Web jaanch nahi ho paayi" + (sErr ? ": " + sErr : (typeof lastSearchError === "string" && lastSearchError ? ": " + lastSearchError : " (Settings mein Tavily key daalo).")) + " Revision AI ki yaaddasht se hai, kitab se milaa lena.";
              else {
                try {
                  const ck = parseChk(await ask(CSYS, chkText(qz.qs, qz.rv, res, done_.filter(i => res[i])) + "\n\nSirf JSON array.", true), qz.qs.length);
                  for (const i of done_) if (ck[i]) qz.rv[i].chk = Object.assign(ck[i], { src: (ck[i].s || []).map(n => (res[i] || [])[n - 1]).filter(Boolean).map(x => host(x.url)).filter((v, j, a) => v && a.indexOf(v) === j) });
                } catch (e) { qz.rvMsg = "ℹ️ Web jaanch ka jawab nahi aaya: " + (e.message || "") + ". Revision AI ki yaaddasht se hai."; }
              }
              qz.rvStep = "";
            }
          } catch (e) { qz.rvMsg = "⚠️ " + (e.message || "revision nahi bana"); }
          qz.rvBusy = false; draw();
        }
        if (nWrong) w.append(h("div", { class: "js-bar" }, btn(qz.rvBusy ? "⏳ " + (qz.rvStep || "Revision ban raha hai…") : "🔎 Galat sawalon ka 360° revision (" + nWrong + ", ek call)", "main", () => reviseGo(qz.qs.map((q, i) => i).filter(i => qz.picks[i] !== qz.qs[i].a)), qz.rvBusy ? { disabled: "" } : null), btn(qz.onlyWrong ? "Saare sawal dikhao" : "Sirf galat dikhao", "ghost", () => { qz.onlyWrong = !qz.onlyWrong; draw(); })));
        if (qz.rvMsg) w.append(h("p", { class: "ban danger", text: qz.rvMsg }));
        qz.qs.forEach((q, i) => {
          const ok = qz.picks[i] === q.a; if (qz.onlyWrong && ok) return;
          const pk = qz.picks[i], r = qz.rv[i];
          w.append(h("div", { class: "js-item", style: "display:block;white-space:pre-wrap" }, h("b", { text: (ok ? "✅ " : "❌ ") + (i + 1) + ". " + qLabel(q) }), qImg(q), q.f ? figDom(figNode(q.f)) : null,
            h("div", { class: "hint", text: "सही: " + q.o[q.a] + (!ok && pk >= 0 && q.o[pk] ? "\nआपका जवाब: " + q.o[pk] : !ok ? "\nआपने जवाब नहीं दिया" : "") + (q.e ? "\n" + q.e : "") }),
            r ? h("div", { style: "margin-top:8px;padding:8px;border-radius:10px;background:var(--soft)" },
              h("b", { text: "🔎 360° revision" }),
              r.chk && r.chk.a === "galat" ? h("div", { class: "ban danger", text: "⚠️ वेब के अनुसार इस सवाल का दिया हुआ जवाब गलत हो सकता है" + (r.chk.fix ? ": सही — " + r.chk.fix : "") + ". किताब से ज़रूर मिलाएँ।" }) : null,
              r.chk && r.chk.a === "ok" ? h("div", { style: "color:#15803d", text: "🌐 वेब से जवाब की पुष्टि हुई" }) : null,
              r.g ? h("div", { style: "color:#b45309", text: "❗ गलती की वजह: " + r.g }) : null,
              r.c ? h("div", { text: (r.chk ? (r.chk.c === "ok" ? "✅ " : r.chk.c === "galat" ? "❌ " : "❓ ") : "") + "📖 " + r.c }) : null,
              r.w.length ? h("div", { text: "विकल्प:\n" + r.w.map((x, k) => (k === q.a ? "✅ " : "✖ ") + x).join("\n") }) : null,
              r.f.length ? h("div", { text: "📌 जुड़े तथ्य:\n" + r.f.map((x, k) => { const c = r.chk && r.chk.f[k]; return (c === "ok" ? "✅ " : c === "galat" ? "❌ " : r.chk ? "❓ " : "• ") + x + (c === "galat" && r.chk.fx[k] ? "\n   → सही: " + r.chk.fx[k] : ""); }).join("\n") }) : null,
              r.chk && r.chk.src && r.chk.src.length ? h("div", { class: "hint", text: "🌐 स्रोत: " + r.chk.src.join(", ") + "  (✅ पुष्ट · ❌ गलत · ❓ वेब पर नहीं मिला)" }) : null,
              r.t ? h("div", { text: "💡 याद रखने की ट्रिक: " + r.t }) : null,
              r.v.length ? h("div", { text: "🔁 ऐसे सवाल भी आ सकते हैं:\n" + r.v.map(x => "• " + x).join("\n") }) : null) : null,
            !r && !q.img ? h("div", { class: "js-bar" }, btn(qz.rvBusy ? "⏳…" : "🔎 360° revision", "ghost", () => reviseGo([i]), qz.rvBusy ? { disabled: "" } : null)) : null));
        });
        w.append(h("div", { class: "js-bar" }, btn("🔁 Ek aur test", "main", () => { qz = null; startTest(); }), btn("📝 Galat sawal Notebook mein", "ghost", () => { const wrong = qz.qs.map((q, i) => ({ q, i })).filter(x => qz.picks[x.i] !== x.q.a && !x.q.img); if (window.mmTools) wrong.forEach(x => window.mmTools.addNote(x.q.q + "\nSahi: " + x.q.o[x.q.a] + (x.q.e ? "\n" + x.q.e : "") + (qz.rv && qz.rv[x.i] ? "\n\n360° revision:\n" + qz.rv[x.i].c + (qz.rv[x.i].f.length ? "\n" + qz.rv[x.i].f.map(y => "• " + y).join("\n") : "") + (qz.rv[x.i].t ? "\nट्रिक: " + qz.rv[x.i].t : "") : ""), x.q.t, "Galti")); toast(wrong.length + " sawal Notebook mein." + (qz.qs.some((q, i) => q.img && qz.picks[i] !== q.a) ? " Chitra wale Notebook mein nahi jaate." : "")); }), btn("Band karo", "ghost", () => { qz = null; draw(); })));
        return w;
      }
      if (qz && qz.busy) { w.append(h("p", { text: "⏳ " + (qz.msg || "AI sawal bana raha hai…") })); return w; }
      if (qz && qz.qs) {
        w.append(h("p", { class: "hint", text: "Test #" + qz.n + " · " + qz.qs.length + " sawal · Mushkil: " + qz.diff + (qz.note ? "\n" + qz.note : ""), style: "white-space:pre-wrap" }));
        qz.qs.forEach((q, i) => w.append(h("div", { class: "js-item", style: "display:block" }, h("b", { text: (i + 1) + ". " + (q.rep ? "🔁 " : "") + qLabel(q) }), qImg(q), q.f ? figDom(figNode(q.f)) : null, h("div", { class: "hint", text: q.t + " · " + LVN[testLvl(D, q.t, testCfg(D))] }),
          ...q.o.map((o, j) => btn(o, qz.picks[i] === j ? "main" : "ghost", () => { qz.picks[i] = j; draw(); }, { style: "display:block;width:100%;text-align:left;margin-top:6px", "aria-pressed": String(qz.picks[i] === j) })))));
        const left = qz.qs.filter((_, i) => qz.picks[i] === undefined).length;
        w.append(h("div", { class: "js-bar" }, btn(left ? "Baaki " + left + " sawal" : "✅ Jama karo", "main", () => {
          if (left && !confirm(left + " sawal chhoote hain, ye galat ginenge. Jama karein?")) return;
          qz.res = grade(D, qz.qs, qz.picks, D.plan); D.tn = (D.tn || 0) + 1; qz.n = D.tn; qz.showScore = true;
          D.tests.push({ n: qz.n, date: today(), c: qz.res.c, total: qz.res.total, by: qz.res.by, dl: qz.diff }); save(D); draw();
        }), btn("✖️ Chhodo", "ghost", () => { qz = null; draw(); })));
        return w;
      }
      const cfg = testCfg(D), set = key => v => { D.tcfg = Object.assign({}, D.tcfg, { [key]: v }); };
      const row = (label, val, opts, key) => { const s = h("select", { "aria-label": label, style: "padding:8px;border-radius:10px;max-width:60%" }, opts.map(([v, l]) => h("option", { value: String(v), text: l, selected: String(val) === String(v) ? "selected" : null }))); s.onchange = () => { set(key)(s.value); save(D); draw(); }; return h("div", { class: "js-item" }, h("span", { text: label }), s); };
      w.append(h("p", { class: "hint", text: "Jitne test chaho banao: har baar naye sawal, Hindi mein. Mushkil aapke number ke hisaab se apne aap badhta-ghatta hai. Har sawal ki alag se jaanch hoti hai: jinka jawab ek se zyada ya nikalta nahi, wo hata diye jaate hain. Chart/aakriti zaroori ho to dikhegi." }),
        row("Topic kahan se", cfg.src, [["today", "Aaj ke topic"], ["syl", "Poore syllabus se (kamzor pehle)"]], "src"),
        row("Kitne topic", cfg.k, [1, 2, 3, 4, 5, 6].map(n => [n, n + " topic"]), "k"),
        row("Har topic ke sawal", cfg.per, PER.map(n => [n, n + " sawal"]), "per"),
        row("Mushkil", cfg.diff, [["auto", "Auto (mere level ke hisaab se)"], ["0", "Aasaan"], ["1", "Madhyam"], ["2", "Kathin"]], "diff"),
        h("div", { class: "js-bar" }, btn("▶️ Test shuru karo", "main", () => startTest())));
      const ts = D.tests.filter(t => t.n).slice(-8).reverse();
      if (ts.length) {
        const d = h("details", {}, h("summary", { text: "📊 Test ka hisaab (" + (D.tn || ts.length) + " test)" }));
        for (const t of ts) d.append(h("div", { class: "hint", text: "#" + t.n + " · " + t.date + " · " + t.c + "/" + t.total + " (" + Math.round(100 * t.c / Math.max(1, t.total)) + "%) · " + (t.dl || "") }));
        const pc = ts.map(t => Math.round(100 * t.c / Math.max(1, t.total))); if (pc.length >= 2) d.append(h("p", { class: "hint", text: "Pichhle " + pc.length + " test ka average: " + Math.round(pc.reduce((a, b) => a + b, 0) / pc.length) + "% · " + (pc[0] > pc[pc.length - 1] ? "📈 sudhar raha hai" : pc[0] < pc[pc.length - 1] ? "📉 thoda gira, mehnat badhao" : "barabar") }));
        w.append(d);
      } else { const last = D.tests[D.tests.length - 1]; if (last) w.append(h("p", { class: "hint", text: "Pichhla test (" + last.date + "): " + last.c + "/" + last.total })); }
      return w;
    }
    // ek topic ke sawal: zyada banao (jaanch mein kuch hat sakte hain), phir alag jaanch, phir utne rakho jitne maange
    async function topicQs(p, cfg, exam, extra, mist) {
      const L = testLvl(D, p.t, cfg), B = window.mmBank, old = B ? await B.pick(exam, p.s, p.t, cfg.per) : [], need = cfg.per - old.length;
      if (need <= 0 && !extra) return { qs: old, vr: [], drop: 0, checked: old.length, want: cfg.per, roman: 0 };      // asli paper ke sawal kaafi hain: AI call nahi
      const eg = B ? await B.samples(exam, p.s, p.t, 5) : [], real = RAIL.test(exam) || eg.length, over = Math.min(28, Math.max(3, Math.ceil(need * 1.5))), l = D.tlast[p.t], asked = (D.asked[p.t] || []).slice(-30);
      const prompt = "Exam: " + exam + (D.past.length ? ". Pichhla nichod: " + D.past[D.past.length - 1].s : "") + "\nTopic (subject: topic | level | pichhla number): " + p.s + ": " + p.t + " | level: " + LVN[L] + " (" + (real ? "STAR: bilkul asli " + exam + " ke pichhle saal ke paper jaisa, na usse kathin na aasaan; chhote saaf sawal, 1-3 step" : LVHINT.hint(p.s, L)) + ") | " + (l ? "pichhla test " + l.c + "/" + l.t : "pehle test nahi") +
        "\nKul " + over + " sawal, sirf is topic ke, is level ke mix ke saath. Har sawal alag concept/numbers ka ho." + (asked.length ? "\n\nPehle poochhe ja chuke sawal (inhe ya inke jaise mat do):\n" + asked.map(x => "- " + x).join("\n") : "") + (eg.length ? "\n\nAsli paper ke namoone (bhasha, lambai aur star yahi rakho; inhe dohrana mat):\n" + eg.map(x => "- " + x).join("\n") : "") +
        (p.s === "Maths" ? "\nMaths ke har sankhyatmak sawal mein \"x\": sirf ganit-sutra jisse sahi jawab nikalta hai (ank aur + - * / ^ ( ) sqrt() pi)." : "") + extra + "\nSirf JSON array.";
      const topics = [p.t].concat(mist.map(m => m.t)), hiOn = p.s !== "English";
      let raw;
      try { raw = await ask(QSYS, prompt + (hiOn ? "\n\nYaad rakho: sab sawal aur options Devanagari Hindi mein." : ""), true); }
      catch (e) { if (!old.length) throw e; return { qs: old, vr: [], drop: 0, checked: old.length, want: cfg.per, roman: 0 }; }   // AI na chale to bhi asli sawal
      let all = parseQs(raw, topics, mist.length), roman = 0;
      if (hiOn) {   // Hinglish mein aaye sawal: ek call mein Hindi karwao, phir bhi na ho to hata do
        const bad = all.filter(q => !isHi(q));
        if (bad.length) {
          roman = bad.length; let fixed = [];
          try { fixed = parseQs(await ask(HSYS, JSON.stringify(bad.map(q => ({ q: q.q, o: q.o, a: q.a, e: q.e || "", g: q.g, t: q.t || p.t, m: q.mi >= 0 ? q.mi : undefined, f: q.f || undefined }))), true), topics, mist.length).filter(isHi); } catch (e) { /* hindi na bane to hata denge */ }
          all = all.filter(isHi).concat(fixed);
        }
      }
      const strict = /math|reason/i.test(p.s), before = all.length; all = all.filter(codeOk);
      let drop = before - all.length, checked = 0;
      if (all.length) {      // naye aur galti wale, dono ki jaanch
        try {
          const v = parseVerdict(await ask(VSYS, "Sawal:\n" + verifyText(all) + "\nSirf JSON array.", true)), r = applyVerdict(strict && v ? all.filter((_, i) => v[i]) : all, null);
          if (!v) throw new Error("jaanch");
          const ok = all.filter((q, i) => v[i] ? v[i].ok && v[i].a === q.a : !strict); checked = r.keep.length; drop += all.length - ok.length; all = ok;
        } catch (e) { if (strict) { drop += all.length; all = []; } checked = -1; }          // maths/reasoning bina jaanch ke nahi dikhate
      }
      const qs = old.concat(all.filter(q => q.mi < 0).map(q => Object.assign(q, { t: p.t }))), vr = all.filter(q => q.mi >= 0);
      return { qs: qs.slice(0, cfg.per), vr, drop, checked, want: cfg.per, roman };
    }
    // test banao: har topic alag call mein, level aur pichhla number ke saath, Hindi mein
    async function startTest() {
      if (qz) return;
      const cfg = testCfg(D), picks = pickTopics(D, cfg);
      if (!picks.length) { toast(cfg.src === "today" ? "Pehle plan banao (ya 'Poore syllabus se' chuno)." : "Pehle syllabus ya plan banao."); return; }
      const banked = window.mmBank && (await window.mmBank.info()).length;
      if (!banked && (typeof ask !== "function" || (typeof hasAnyAiKey === "function" && !hasAnyAiKey()))) { toast("Settings mein ek AI key daalo."); return; }
      const x = nextExam(D), exam = x ? x.e.n : "competitive exam", td = ymd();
      // galti ke sawal: wahi sawal nahi, wahi concept ka NAYA sawal. Jo aaj pehle hi aa chuka, wo chhodo; kam dikhe wale pehle
      const mist = (D.mist || []).filter(m => !m.img && m.sh !== td).sort((a, b) => String(a.sh || "").localeCompare(String(b.sh || ""))).slice(0, 3);
      const sirPts = /GK|GS|GA|current/i.test(picks.map(t => t.s + " " + t.t).join(" ")) ? sirFacts(D, 12) : "";
      const lv = Math.round(picks.reduce((a, p) => a + testLvl(D, p.t, cfg), 0) / picks.length), diff = LVN[lv] + (cfg.diff === "auto" ? " (auto)" : "");
      qz = { busy: true, msg: "Sawal ban rahe hain…" }; draw();
      try {
        const res = []; let fail = "";
        for (let i = 0; i < picks.length; i += 2) {                 // do-do topic ek saath
          qz.msg = "Sawal ban rahe hain: topic " + Math.min(i + 2, picks.length) + "/" + picks.length + " (har topic " + cfg.per + " sawal + jaanch)…"; draw();
          const part = await Promise.all(picks.slice(i, i + 2).map((p, j) => topicQs(p, cfg, exam,
            (i + j === 0 && mist.length ? "\n\nGalti ke concept (inke naye sawal alag se, upar ki ginti ke alawa):\n" + mist.map((m, k) => k + ". " + m.t + " | purana sawal: " + m.q + " | sahi jawab: " + m.o[m.a] + (m.e ? " | vyakhya: " + m.e : "")).join("\n") : "") +
            (i + j === 0 && sirPts ? "\n\nCurrent affairs ke 2-3 sawal in points se banao (sir ki PDF ke, ye bhi Hindi mein):\n" + sirPts : ""), i + j === 0 ? mist : []).catch(e => { fail = e.message || "AI nahi chala"; return null; })));
          res.push(...part.filter(Boolean));
        }
        const qs = res.flatMap(r => r.qs); if (window.mmBank) window.mmBank.markSeen(qs); if (qs.length < 3) throw new Error(fail || "AI ne theek sawal nahi diye. Dobara try karo.");
        const used = new Set(), vr = [];
        for (const r of res) for (const q of r.vr) if (!used.has(q.mi) && q.q !== mist[q.mi].q) { used.add(q.mi); vr.push(Object.assign(q, { mk: mist[q.mi].q, rep: true })); }
        // wahi purana sawal sirf ek baar, 3+ din baad (tab tak bhool chuke hote ho)
        const same = (D.mist || []).find(m => !m.same && (!m.d || dayDiff(m.d, td) >= 3) && !qs.some(q => q.q === m.q));
        const pic = same && same.img ? await window.mmBank.image(same.img) : null;                 // bank hata diya ho to chitra wala sawal chhodo
        const old = same && (!same.img || pic) ? [{ t: same.t, q: same.q, o: same.o, a: same.a, e: same.e, f: cleanFig(same.f), rep: true, mk: same.q, same: true, ...(pic ? { img: pic, id: same.img } : {}) }] : [];
        const drop = res.reduce((a, r) => a + r.drop, 0), short = res.filter(r => r.qs.length < r.want).length, unchecked = res.some(r => r.checked < 0);
        const note = [drop ? "🔎 Jaanch mein " + drop + " sawal hata diye (ek se zyada jawab ya adhure)." : "", short ? short + " topic ke sawal maange se kam bane (jaanch ke baad)." : "", unchecked ? "⚠️ Kuch sawalon ki jaanch nahi ho payi." : "", fail ? "⚠️ Ek topic nahi bana: " + fail : ""].filter(Boolean).join("\n");
        for (const q of qs.filter(x => !x.img)) { const a = (D.asked[q.t] = D.asked[q.t] || []); a.push(q.q.slice(0, 70)); }
        save(D);
        qz = { qs: qs.concat(vr, old), picks: {}, diff, note, n: (D.tn || 0) + 1 };
      } catch (e) { qz = null; toast("⚠️ " + (e.message || "AI nahi chala")); }
      draw();
    }
    function setReminder(text) {
      const r = remindNow(text, arm); D = load();
      if (!r) { toast("Samay samajh nahi aaya. Aise likho: shaam 6 baje, kal subah 7:30, 30 minute baad."); return false; }
      toast((r.native ? "Set: " : "Set (app khula ho tab hi bajega): ") + fmtAt(r.at));
      if (!r.native) setTimeout(() => toast("⏰ " + r.txt), Math.min(r.at - Date.now(), 2147e6));
      return true;
    }
    function addExam(e) { examNow(e); D = load(); }
    // Widget ke "Bolo" ya likhi hui baat: exam ho to calendar mein, warna yaad dilana
    function handleSay(text) {
      text = String(text || "").trim(); if (!text) return;
      if (/\b(exam|pariksha)\b|परीक्षा/i.test(text) && !/yaad\s*dil/i.test(text)) {
        const e = parseExam(text); if (!e) { toast("Exam ki tareekh samajh nahi aayi. Aise bolo: SSC exam 12 March."); return; }
        addExam(e); toast("📅 Exam joda: " + e.n + " · " + e.d + " (" + dayDiff(ymd(), e.d) + " din)"); draw(); return;
      }
      if (setReminder(text)) draw();
    }
    function caBox() {
      const w = h("div", { class: "js-card" }, h("h3", { text: "📰 Aaj ka current affairs" }));
      if (D.ca && D.ca.date === today()) w.append(h("div", { class: "chatlog", style: "white-space:pre-wrap;max-height:none;color:inherit;font-size:14px", text: D.ca.text }));
      else w.append(h("p", { class: "hint", text: "Web (Tavily) se aaj ki 5 zaroori khabar aur 1 sawal. Din mein ek baar." }), h("div", { class: "js-bar" }, btn("📰 Dikhao", "main", async ev => { ev.target.textContent = "⏳ Khabar la raha hoon…"; try { await caBrief(); D = load(); draw(); } catch (e) { toast("⚠️ " + e.message); ev.target.textContent = "📰 Dikhao"; } })));
      return w;
    }
    function remBox() {
      const t = h("input", { type: "text", placeholder: "jaise: kal subah 6 baje Hindi revision", maxlength: 120, "aria-label": "Yaad dilane ki baat", style: inp });
      const live = D.rem.filter(r => r.daily || r.at > Date.now());
      const w = h("div", { class: "js-card" }, h("h3", { text: "⏰ Yaad dilao" }), t,
        h("div", { class: "js-bar" },
          btn("⏰ Set karo", "main", () => { if (setReminder(t.value)) draw(); }),
          (window.SpeechRecognition || window.webkitSpeechRecognition) ? btn("🎤 Bolo", "ghost", () => { try { const R = window.SpeechRecognition || window.webkitSpeechRecognition, r = new R(); r.lang = "hi-IN"; r.onresult = e => { t.value = e.results[0][0].transcript; }; r.onerror = () => toast("Mic nahi chala. Keyboard ka mic use karo."); r.start(); } catch (e) { toast("Mic nahi chala."); } }) : null),
        h("p", { class: "hint", text: "Bolne ke liye keyboard ka 🎤 bhi chalta hai. \"roz\" likho to har din dohrayega." }));
      for (const r of live.sort((a, b) => a.at - b.at)) w.append(h("div", { class: "js-item", style: "display:block" }, h("b", { text: r.txt }), h("div", { class: "hint", text: (r.daily ? "🔁 roz · " : "") + new Date(r.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }),
        btn("🗑️", "ghost", () => { disarm(r.id); D.rem = D.rem.filter(x => x.id !== r.id); save(D); draw(); })));
      return w;
    }
    // ---------- har exam ka syllabus: dhundo/template/khud likho -> tick -> save; phir topic ka level aur % bar
    const sy = { name: "", txt: "", tpl: Object.keys(TEMPLATES)[0], pend: null, busy: false, fail: "", openSub: new Set() };
    const setPend = (name, subjects, src, note, how) => { sy.pend = { name, subjects, off: new Set(), src, note, how }; sy.fail = ""; };
    async function findSyl() {
      const name = sy.name.trim(); if (!name) { toast("Pehle exam ka naam likho."); return; }
      sy.busy = true; sy.fail = ""; draw();
      try { const r = await lookupSyllabus(name); setPend(name, r.subjects, r.src, r.note, "web"); }
      catch (e) { sy.pend = null; sy.fail = e.message || "Web se nahi mila."; }
      sy.busy = false; draw();
    }
    function sylBox() {
      const w = h("details", { class: "acc" }, h("summary", { text: "📚 Syllabus, level aur progress" }));
      const b = h("div", { class: "acc-body" }), x = nextExam(D);
      if (!sy.name) sy.name = x ? x.e.n : (D.exams[0] ? D.exams[0].n : "");
      const key = sylKey(D, sy.name), cur = key ? D.syl[key] : null, saved = Object.keys(D.syl);

      if (sy.pend) {
        const p = sy.pend, pb = h("div", { class: "js-card" }, h("h3", { text: "✅ Tick karo: " + p.name }),
          h("p", { class: "hint", style: "white-space:pre-wrap", text: (p.how === "web" ? "🔎 Web se" : p.how === "template" ? "📋 Aam template" : "✍️ Aapka likha") + " · " + countTopics(p.subjects) + " topic. Jo aapke exam mein nahi, uska tick hata do." + (p.note ? "\n" + p.note : "") + (p.src ? "\nSource: " + p.src : "") + (p.how !== "manual" ? "\nOfficial notification se ek baar milakar dekh lena." : "") }));
        for (const [s, ts] of Object.entries(p.subjects)) {
          const keys = ts.map(t => s + "\u0001" + t);
          pb.append(h("div", { class: "js-bar" }, h("b", { text: s + " (" + ts.length + ")", style: "flex:1 1 100%" }), btn("Sab chuno", "ghost", () => { keys.forEach(k => p.off.delete(k)); draw(); }), btn("Sab hatao", "ghost", () => { keys.forEach(k => p.off.add(k)); draw(); })));
          for (const t of ts) { const k = s + "\u0001" + t; pb.append(h("label", { style: "display:flex;gap:8px;align-items:center;padding:5px 0;font-size:14px" }, h("input", { type: "checkbox", checked: p.off.has(k) ? null : true, onchange: ev => { if (ev.target.checked) p.off.delete(k); else p.off.add(k); }, style: "width:auto;margin:0" }), h("span", { text: t }))); }
        }
        pb.append(h("div", { class: "js-bar" }, btn("💾 Syllabus save", "main", () => {
          const sub = {}; for (const [s, ts] of Object.entries(p.subjects)) { const k = ts.filter(t => !p.off.has(s + "\u0001" + t)); if (k.length) sub[s] = k; }
          if (!Object.keys(sub).length) { toast("Kam se kam ek topic tick karo."); return; }
          const kk = saveSyl(D, p.name, sub, p.src, today()); save(D); sy.name = kk; sy.pend = null; sy.fail = "";
          toast("Save: " + kk + " ke " + countTopics(sub) + " topic." + (D.exams.some(e => e.n.toLowerCase() === kk.toLowerCase()) ? "" : " Is naam ka exam calendar mein jodoge to plan isi syllabus se banega."));
          draw();
        }), btn("✖️ Chhodo", "ghost", () => { sy.pend = null; draw(); })));
        b.append(pb);
      }

      if (saved.length > 1) b.append(h("div", { class: "js-bar" }, ...saved.map(n => btn(n, n === key ? "main" : "ghost", () => { sy.name = n; draw(); }))));
      if (cur) {
        const st = sylStats(D, cur);
        b.append(h("h4", { text: key + ": syllabus " + st.pct + "% (" + st.seen + "/" + st.n + " topic shuru)" }),
          h("div", { class: "js-pbar", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": st.pct }, h("i", { style: "width:" + st.pct + "%" })),
          h("p", { class: "hint", text: "Mazboot topic 100%, Theek 60%, Shuru 25% (padha ho to) ginta hai. Test ke baad level apne aap badlega; aap bhi badal sakte ho." + (cur.src ? " Source: " + cur.src : "") }));
        for (const [s, ts] of Object.entries(cur.subjects)) {
          const ss = st.subs[s], dt = h("details", { open: sy.openSub.has(s) ? true : null, ontoggle: ev => { if (ev.target.open) sy.openSub.add(s); else sy.openSub.delete(s); } },
            h("summary", { text: s + " · " + ss.pct + "% · " + ss.n + " topic (" + ss.lv[2] + " mazboot, " + ss.lv[1] + " theek, " + ss.lv[0] + " shuru)" }));
          dt.append(h("div", { class: "js-pbar sm" }, h("i", { style: "width:" + ss.pct + "%" })));
          for (const t of ts) {
            const l = D.tlast[t], sel = h("select", { "aria-label": t + " ka level", style: "padding:6px;border-radius:10px" }, LV.map((n, i) => h("option", { value: String(i), text: n, selected: lvl(D, t) === i ? "selected" : null })));
            sel.onchange = () => { D.lvl[t] = +sel.value; save(D); draw(); };
            dt.append(h("div", { class: "js-item" }, h("span", { text: t + (l ? " · test " + l.c + "/" + l.t : "") }), sel));
          }
          b.append(dt);
        }
        b.append(h("div", { class: "js-bar" }, btn("🗑️ Ye syllabus hatao", "ghost", () => {
          if (!confirm(key + " ka syllabus hata dein? Level aur kamzor topic ka hisaab rehta hai.")) return;
          delete D.syl[key]; if (!D.plan || !D.plan.tasks.some(t => t.st)) D.plan = makePlan(D, today()); save(D); draw();
        })));
      } else if (!sy.pend) b.append(h("p", { class: "hint", text: "Is exam ka syllabus abhi nahi hai. Neeche se dhundo, template lo ya khud likho. Tab plan aur test sirf is exam ke topic se banenge." }));

      const nm = h("input", { type: "text", list: "mm-syl-names", placeholder: "Exam ka naam (jaise SSC CGL)", maxlength: 40, value: sy.name, "aria-label": "Syllabus kis exam ka", style: inp, oninput: ev => { sy.name = ev.target.value; } });
      const dl = h("datalist", { id: "mm-syl-names" }, ...[...new Set(D.exams.map(e => e.n).concat(saved))].map(n => h("option", { value: n })));
      b.append(h("h4", { text: "➕ Naya syllabus (har exam ka alag)" }), nm, dl,
        h("div", { class: "js-bar" }, btn(sy.busy ? "⏳ Dhundh raha hoon…" : "🔎 Web se syllabus dhundo", "main", findSyl, sy.busy ? { disabled: "" } : null)));
      if (sy.fail) b.append(h("p", { class: "ban danger", text: "⚠️ " + sy.fail + " Neeche bade exam ka template lo ya khud likho." }));
      const tpl = h("select", { "aria-label": "Template", style: inp, onchange: ev => { sy.tpl = ev.target.value; } }, ...Object.keys(TEMPLATES).map(n => h("option", { value: n, text: n, selected: sy.tpl === n ? "selected" : null })));
      b.append(h("p", { class: "hint", text: "Web na mile to bade exam ka aam template:" }), tpl,
        h("div", { class: "js-bar" }, btn("📋 Template lo", "ghost", () => { if (!sy.name.trim()) { toast("Pehle exam ka naam likho."); return; } setPend(sy.name.trim(), cleanSyl(TEMPLATES[sy.tpl]), "", "Ye aam template hai, aapke exam ka asli syllabus alag ho sakta hai.", "template"); draw(); })));
      const ta = h("textarea", { rows: 5, placeholder: "Maths: Percentage, Algebra, Geometry\nReasoning: Series, Blood relation\nGK/GS: Polity (Samvidhan), Economy", "aria-label": "Khud syllabus likho", style: inp, oninput: ev => { sy.txt = ev.target.value; } }, sy.txt);
      b.append(h("p", { class: "hint", text: "Ya khud likho (har subject nayi line, topic comma se alag):" }), ta,
        h("div", { class: "js-bar" }, btn("✍️ Tick list banao", "ghost", () => { const sub = parseManual(sy.txt); if (!sy.name.trim()) { toast("Pehle exam ka naam likho."); return; } if (!sub) { toast("Aise likho: Maths: Percentage, Algebra"); return; } setPend(sy.name.trim(), sub, "", "", "manual"); draw(); })));
      w.append(b); return w;
    }
    // ---------- sir ki PDF (Telegram bot) aur sir ke topic ka seekha hua dhang
    const sr = { busy: false, msg: "", tok: null };
    async function sirGo() {
      sr.busy = true; sr.msg = ""; draw();
      try { const r = await tgSync(); sr.msg = r.added ? "✅ " + r.added + " nayi PDF judi" + (r.err ? ". Par: " + r.err : ".") : r.err ? "⚠️ " + r.err : "Nayi PDF nahi mili. Sir ki PDF apne bot ko forward karo."; }
      catch (e) { sr.msg = "⚠️ " + (e.message || "nahi hua"); }
      sr.busy = false; D = load(); draw();
    }
    async function sirPick(file) {
      sr.busy = true; sr.msg = ""; draw();
      try { const r = await sirFile(file); sr.msg = r.dup ? "Ye PDF pehle judi hui hai." : "✅ PDF judi: " + r.n + " point mile."; }
      catch (e) { sr.msg = "⚠️ " + (e.message || "PDF nahi padh payi"); }
      sr.busy = false; D = load(); draw();
    }
    function sirBox() {
      const w = h("details", { class: "acc" }, h("summary", { text: "📨 Sir ki PDF aur unke topic" }));
      const b = h("div", { class: "acc-body" }), tg = D.tg, S = D.sir, prof = sirProfile(D);
      b.append(h("p", { class: "hint", style: "white-space:pre-wrap", text: "Sir ki roz ki current affairs PDF Gemini padhkar saar banata hai, wo 📰 current affairs mein judti hai, aur AI seekhta hai ki sir kin topic par zor dete hain.\nSabse aasaan: Telegram se PDF phone mein download karo, phir neeche '📄 PDF chuno' dabao (ya Telegram mein PDF par Share → Mantrimandal).\nBot wala raasta (optional): @BotFather → /newbot → token neeche daalo → bot ko /start → PDF bot ko forward." }));
      const pf = h("input", { type: "file", accept: "application/pdf,.pdf", style: "display:none", onchange: ev => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ""; if (f) sirPick(f); } });
      b.append(pf, h("div", { class: "js-bar" }, btn(sr.busy ? "⏳ Pad raha hoon…" : "📄 PDF chuno", "main", () => pf.click(), sr.busy ? { disabled: "" } : null)));
      if (typeof getKeys === "function" && !getKeys("gemini").length) b.append(h("p", { class: "ban danger", text: "⚠️ PDF padhne ke liye Settings mein Gemini key chahiye." }));
      const ti = h("input", { type: "password", placeholder: tg.token ? "Token save hai (badalna ho to naya daalo)" : "Bot token (123456:ABC...)", "aria-label": "Telegram bot token", autocomplete: "off", style: inp, oninput: ev => { sr.tok = ev.target.value; } });
      const wi = h("input", { type: "text", placeholder: "Sir ka naam (optional, jaise: Rakesh Sir)", maxlength: 40, value: tg.who || "", "aria-label": "Sir ka naam", style: inp, oninput: ev => { sr.who = ev.target.value; } });
      b.append(ti, wi, h("div", { class: "js-bar" }, btn("💾 Save", "main", async () => {
        const t = (sr.tok || "").trim(), E = load(); if (t) { if (!TGTOK.test(t)) { toast("Token aisa dikhta hai: 123456789:AAH... (poora copy karo)"); return; }
          try { const me = await tgApi(t, "getMe", {}); E.tg.token = t; E.tg.bot = me.username || ""; E.tg.chat = null; E.tg.off = 0; toast("Bot mila: @" + (me.username || "")); } catch (e) { toast("⚠️ " + e.message); return; } }
        if (sr.who !== undefined) E.tg.who = norm(sr.who).slice(0, 40); sr.tok = null; save(E); D = load(); draw();
      }), tg.token ? btn(sr.busy ? "⏳ Pad raha hoon…" : "📥 Abhi PDF laao", "ghost", sirGo, sr.busy ? { disabled: "" } : null) : null));
      if (tg.token) b.append(h("p", { class: "hint", text: "Bot: @" + (tg.bot || "?") + (tg.chat ? " · malik jura" : " · abhi bot ko /start bhejo") + (tg.who ? " · sirf \"" + tg.who + "\" ki PDF" : " · har PDF") }));
      if (sr.msg) b.append(h("p", { class: sr.msg[0] === "⚠" ? "ban danger" : "hint", text: sr.msg }));
      if (S.n) {
        b.append(h("h4", { text: "🧑‍🏫 Sir ka dhang (" + S.n + " PDF se seekha)" }), h("p", { class: "hint", style: "white-space:pre-wrap", text: prof.txt }));
        const dd = h("details", { class: "acc" }, h("summary", { text: "📖 Sir ki saari khabar padho (" + S.items.length + ")" })), by = {};
        for (const i of S.items.slice().sort((a, c) => c.d.localeCompare(a.d))) (by[i.c === "Revision" ? "अन्य" : i.c] = by[i.c === "Revision" ? "अन्य" : i.c] || []).push(i);
        for (const [c, l] of Object.entries(by).sort((a, c) => c[1].length - a[1].length)) {
          dd.append(h("h4", { text: c + " (" + l.length + ")" }));
          for (const i of l) dd.append(h("div", { class: "js-item", style: "display:block;white-space:pre-wrap" }, h("b", { text: "🧑‍🏫 " + i.t }), h("div", { text: i.s }), i.r ? h("div", { style: "color:#b26a00", text: "✍️ सर ने लिखा: " + i.r }) : null, h("div", { class: "hint", text: i.d })));
        }
        b.append(dd);
        b.append(h("div", { class: "js-bar" }, btn("🗑️ Sir ka data hatao", "ghost", () => { if (!confirm("Sir ki PDF ka saar aur seekha hua dhang hata dein? Bot ka token rehta hai.")) return; const E = load(); E.sir = fresh().sir; E.ca = null; save(E); D = load(); draw(); })));
      }
      w.append(b); return w;
    }
    function notesBox() {
      const w = h("details", { class: "acc" }, h("summary", { text: "📚 Reel notes (Instagram se PDF)" }));
      w.append(h("div", { class: "acc-body" }, h("p", { class: "hint", text: "Instagram kholte hi baayein taraf 📚 bubble aata hai (Android app mein). Padhai wali reel par screen pakdo, ek baar 'Notes banao': subject-wise PDF Documents/Mantri Notes mein banti hai aur pehle se save points dobara nahi judte." }),
        h("div", { class: "js-bar" }, h("a", { href: "notes.html", class: "btn", style: "padding:10px 14px;border-radius:12px;background:var(--soft);text-decoration:none;color:inherit", text: "📂 Meri reel notes kholo" }))));
      return w;
    }
    function notesGroup() {
      return h("details", { class: "acc" }, h("summary", { text: "📒 Notes (sab ek jagah)" }), h("div", { class: "acc-body" }, window.mmStudy ? window.mmStudy.box(h, btn) : "", notesBox(), sirBox()));
    }
    function bankBox() {
      const w = h("details", { class: "acc" }, h("summary", { text: "🗂️ Pichhle saal ke sawal (question bank)" })), b = h("div", { class: "acc-body" }), st = h("p", { class: "hint", text: "…" });
      const show = async () => { const l = await window.mmBank.info(); st.textContent = l.length ? "Phone mein save (" + l.length + "):\n" + l.map(x => "✅ " + x.exam + ": " + x.n + " sawal" + (x.file ? "\n     file: " + x.file : "")).join("\n") : "Abhi koi bank nahi. Neeche se .json file chuno."; };
      st.style.whiteSpace = "pre-wrap";
      // Android app: ek saath kai file chunne par kuch nahi aata, aur .json filter file ko dhundla kar sakta hai
      const app = typeof Android !== "undefined" && !!Android;
      const f = h("input", { type: "file", accept: app ? null : ".json,application/json", multiple: app ? null : "multiple", "aria-label": "Question bank file", style: inp }), res = h("p", { class: "hint", style: "white-space:pre-wrap" });
      f.onchange = async () => {
        const out = [];
        for (const x of f.files) {
          res.textContent = "📄 Chuni gayi: " + x.name + "\n⏳ Save ho rahi hai, ruko…";
          try {
            if (/\.pdf$/i.test(x.name)) throw new Error("Ye PDF hai. Yahan .json wali question bank file chuno.");
            const r = await window.mmBank.add(await x.text(), x.name); out.push("📄 " + x.name + "\n" + (r.had ? "ℹ️ " + r.exam + " pehle se save thi: dobara nahi judi, wahi taaza ho gayi (" + r.n + " sawal)." : "✅ Save ho gayi: " + r.exam + ", " + r.n + " sawal."));
          } catch (e) { out.push("⚠️ " + x.name + ": " + e.message); }
        }
        res.textContent = out.join("\n"); f.value = ""; show();
      };
      b.append(st, h("p", { class: "hint", text: "PDF nahi, .json file chuno" + (app ? " (ek baar mein ek)." : ".") }), f, res); w.append(b); show(); return w;
    }
    function setBox() {
      const w = h("details", { class: "acc" }, h("summary", { text: "⚙️ Exam aur settings" }));
      const b = h("div", { class: "acc-body" });
      const en = h("input", { type: "text", placeholder: "Exam ka naam (jaise SSC CGL)", maxlength: 40, style: inp }), ed = h("input", { type: "date", "aria-label": "Exam ki tareekh", style: inp });
      b.append(h("h4", { text: "📅 Exam calendar" }));
      for (const p of D.past) b.append(h("p", { class: "hint", text: "🗂️ " + p.s }));
      for (const [i, e] of D.exams.entries()) b.append(h("div", { class: "js-item" }, h("span", { text: e.n + " · " + e.d + " (" + dayDiff(ymd(), e.d) + " din)" }), btn("🗑️", "ghost", () => { D.exams.splice(i, 1); save(D); draw(); })));
      b.append(en, ed, h("div", { class: "js-bar" }, btn("🔎 Web se tareekh dhundo", "ghost", async ev => {
        if (!en.value.trim()) { toast("Pehle exam ka naam likho."); return; }
        ev.target.textContent = "⏳ Dhundh raha hoon…";
        try { const r = await lookupExam(en.value.trim()); if (r.d) { ed.value = r.d; en.value = r.n; toast("Mili: " + r.d + ". " + (r.note || "") + " Official site par pakka karke \"Exam jodo\" dabao."); } else toast("Pakki tareekh nahi mili. " + (r.note || "")); }
        catch (e) { toast("⚠️ " + e.message); }
        ev.target.textContent = "🔎 Web se tareekh dhundo";
      }), btn("➕ Exam jodo", "main", () => { if (!en.value.trim() || !ed.value) { toast("Naam aur tareekh dono do."); return; } D.exams.push({ n: en.value.trim(), d: ed.value }); save(D); draw(); })));
      // agle exam ka syllabus saved ho to uske subject (zor us syllabus ke saath save hota hai), warna purani aam list
      const sy0 = activeSyl(D), subjNames = sy0 ? Object.keys(sy0.subjects) : Object.keys(TOPICS);
      b.append(h("h4", { text: sy0 ? "📚 Subject aur kitna zor (" + nextExam(D).e.n + " ke syllabus ke)" : "📚 Subject aur kitna zor" }));
      for (const s of subjNames) {
        const cw = sy0 ? (sy0.w && sy0.w[s] !== undefined ? +sy0.w[s] : 2) : (D.subs.find(x => x.n === s) || { w: 0 }).w;
        const sel = h("select", { "aria-label": s + " ka zor", style: "padding:6px;border-radius:10px" }, [["0", "nahi"], ["1", "halka"], ["2", "theek"], ["3", "zyada"]].map(([v, l]) => h("option", { value: v, text: l, selected: String(cw) === v ? "selected" : null })));
        sel.onchange = () => { if (sy0) { sy0.w = sy0.w || {}; sy0.w[s] = +sel.value; } else { D.subs = D.subs.filter(x => x.n !== s); if (+sel.value) D.subs.push({ n: s, w: +sel.value }); } save(D); };
        b.append(h("div", { class: "js-item" }, h("span", { text: s }), sel));
      }
      const hrs = h("input", { type: "number", min: 1, max: 12, step: 0.5, value: D.hrs, style: inp, "aria-label": "Roz kitne ghante" });
      const tm = h("input", { type: "time", value: D.tMor, style: inp, "aria-label": "Subah yaad dilane ka samay" }), tc = h("input", { type: "time", value: D.tChk, style: inp, "aria-label": "Shaam ke check-in ka samay" });
      b.append(h("h4", { text: "⏱️ Roz kitne ghante padhna hai" }), hrs, h("h4", { text: "🔔 Subah ka reminder / 🌙 shaam ka check-in" }), tm, tc,
        h("div", { class: "js-bar" }, btn("💾 Settings save", "main", () => { D.hrs = clamp(+hrs.value || 4, 1, 12); D.tMor = tm.value || "07:00"; D.tChk = tc.value || "21:00"; D.plan = D.plan && D.plan.tasks.some(t => t.st) ? D.plan : makePlan(D, today()); save(D); armDaily(D); toast("Save ho gaya."); draw(); })));
      const cs = h("input", { type: "text", placeholder: "Apna topic (subject: topic), jaise Maths: Trigonometry", maxlength: 80, style: inp });
      b.append(h("h4", { text: "➕ Apna topic jodo" }), cs, h("div", { class: "js-bar" }, btn("Jodo", "ghost", () => { const m = cs.value.split(":"); const s = (m[0] || "").trim(), t = (m.slice(1).join(":") || "").trim(); if (!s || !t) { toast("Aise likho: Maths: Trigonometry"); return; } if (sy0) { const arr = (sy0.subjects[s] = sy0.subjects[s] || []); if (!arr.includes(t.slice(0, 60))) arr.push(t.slice(0, 60)); } else { (D.custom[s] = D.custom[s] || []).push(t.slice(0, 60)); if (!D.subs.some(x => x.n === s)) D.subs.push({ n: s, w: 2 }); } save(D); toast("Jud gaya."); draw(); })));
      b.append(h("p", { class: "hint", text: "Ye sab sirf is phone par rehta hai. AI ko sirf test ke topic ke naam jaate hain." }));
      w.append(b); return w;
    }

    function draw() {
      keepTest();
      const was = [...body.querySelectorAll("details.acc")].map(d => d.open);          // kaun sa dibba khula tha, wahi khula rahe
      ensureDay();
      D.rem = D.rem.filter(r => r.daily || r.at > Date.now() - 864e5);
      body.replaceChildren(head(), planBox(), testBox(), notesGroup(), caBox(), remBox(), sylBox(), window.mmBank ? bankBox() : "", setBox());
      pushWidget();
      body.querySelectorAll("details.acc").forEach((d, i) => { if (was[i]) d.open = true; });
    }
    box.addEventListener("toggle", () => { if (box.open) draw(); });
    if (unfinished) box.dataset.test = "1";
    loadPics();
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { D = load(); if (!qz) draw(); } });
    draw();
    if (D.tg.token && Date.now() - (D.tg.last || 0) > 2 * 3600e3) tgSync().then(() => { D = load(); if (!qz) draw(); }).catch(() => {});   // sir ki nayi PDF chupchap le lo
    const q = new URLSearchParams(location.search), sec = q.get("din");
    const openSir = () => { const d = [...body.querySelectorAll("details.acc")].find(x => /Sir ki PDF/.test(x.textContent.slice(0, 40))); if (d) { d.open = true; const up = d.parentElement.closest("details.acc"); if (up) up.open = true; d.scrollIntoView({ block: "start" }); } };
    if (q.get("pdf") && typeof Android !== "undefined" && Android && typeof Android.sharedPdf === "function") {   // Telegram se Share ki hui PDF
      setTimeout(async () => { let b = "", nm = ""; try { b = Android.sharedPdf(); nm = Android.sharedPdfName(); } catch (e) { b = ""; }
        if (!b) { sr.msg = "⚠️ Share ki hui PDF nahi mili."; draw(); return; }
        sr.busy = true; draw(); openSir();
        try { const r = await sirPdf(b, nm, 0); sr.msg = r.dup ? "Ye PDF pehle judi hui hai." : "✅ PDF judi: " + r.n + " point mile."; } catch (e) { sr.msg = "⚠️ " + (e.message || "PDF nahi padh payi"); }
        sr.busy = false; D = load(); draw(); openSir(); }, 600);
    }
    if (sec) {
      box.open = true; draw();
      setTimeout(() => {
        box.scrollIntoView({ behavior: "smooth", block: "start" });
        if (q.get("say")) { let t = ""; try { t = (typeof Android !== "undefined" && Android.say) ? Android.say() : ""; } catch (e) { t = ""; } handleSay(t); }
        else if (sec === "test") { startTest(); const c = body.querySelector(".js-testcard"); if (c) c.scrollIntoView({ block: "start" }); }   // widget ka "📝 Test" button
        else if (sec === "rem") { const i = body.querySelector('input[placeholder^="jaise: kal"]'); if (i) { i.scrollIntoView({ block: "center" }); i.focus(); } }
        else if (sec === "exam") { const d = [...body.querySelectorAll("details.acc")].find(x => /Exam aur settings/.test(x.textContent)); if (d) { d.open = true; const i = d.querySelector('input[placeholder^="Exam ka naam"]'); if (i) { i.scrollIntoView({ block: "center" }); i.focus(); } } }
      }, 500);
    }
    return box;
  }

  window.mmDin = { card, chatIntent, remindNow, examNow, lookupExam, caBrief, retire, weekly, weeklyText, parseDate, parseExam, parseWhen, makePlan, rollover, grade, parseQs, mode, TOPICS, _fresh: fresh,
    testCfg, isHi, parseRev, revText, RSYS, parseChk, chkText, CSYS, sirFile, sirPdf, pickTopics, parseVerdict, applyVerdict, seatOk, testLvl, VSYS, parseSir, addSir, sirFacts, sirProfile, tgSync, toB64, LV, lvl, activeSyl, sylStats, subjectsOf, TEMPLATES, cleanSyl, parseSyl, parseManual, saveSyl, lookupSyllabus, cleanFig, figNode, figStr, QSYS };
})();
