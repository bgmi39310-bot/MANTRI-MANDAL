/* jawab-din.js: "Mera Din". Exam ki tayari ka roz ka saathi.
   Subah ka plan, yaad dilana, shaam ka check-in, AI test, kamzor topic seekhna, bhoole kaam aage badhana, exam calendar.
   Sab kuch sirf is phone ke browser mein ("mm-din"). Cloud (Supabase) mein kuch nahi jata. AI ko sirf topic ke naam jaate hain. */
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

  const fresh = () => ({ exams: [], subs: [{ n: "Maths", w: 3 }, { n: "Reasoning", w: 2 }, { n: "GK/GS", w: 2 }], hrs: 4, tMor: "07:00", tChk: "21:00", custom: {}, past: [], ca: null, plan: null, hist: [], mist: [], streak: 0, sd: "", weak: {}, done: {}, carry: [], tests: [], rem: [] });
  function load() {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { d = null; }
    const f = fresh(); d = Object.assign(f, d && typeof d === "object" ? d : {});
    for (const k of ["exams", "subs", "hist", "carry", "tests", "rem", "past", "mist"]) if (!Array.isArray(d[k])) d[k] = f[k];
    for (const k of ["weak", "done", "custom"]) if (!d[k] || typeof d[k] !== "object") d[k] = {};
    return d;
  }
  function save(D) { try { D.hist = D.hist.slice(-120); D.tests = D.tests.slice(-120); localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* storage band */ } }

  // exam ho gaya: poora hisaab hatao, sirf ek line ka nichod rakho (kamzor/mazboot topic, test ka average) taaki aage samajh bani rahe
  function retire(D, today) {
    const gone = D.exams.filter(e => e.d < today); if (!gone.length) return false;
    const weak = Object.entries(D.weak).filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    const strong = Object.keys(D.done).filter(t => !(D.weak[t] > 0)).slice(-3);
    const tt = D.tests.slice(-30), avg = tt.length ? Math.round(100 * tt.reduce((a, t) => a + t.c / Math.max(1, t.total), 0) / tt.length) : null;
    for (const e of gone) D.past.push({ n: e.n, d: e.d, s: e.n + " (" + e.d + ") ho gaya." + (avg !== null ? " Test ka average " + avg + "%." : "") + (weak.length ? " Kamzor tha: " + weak.join(", ") + "." : "") + (strong.length ? " Achha tha: " + strong.join(", ") + "." : "") });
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
  const bank = (D, s) => (TOPICS[s] || []).concat(D.custom[s] || []);
  function makePlan(D, today) {
    const m = mode(D), subs = D.subs.filter(s => bank(D, s.n).length);
    if (!subs.length) return null;
    const N = clamp(Math.round(D.hrs * 60 / 45) + m.plus, 2, 10);
    const carry = D.carry.slice(0, 3).map(c => ({ s: c.s, t: c.t, tries: (c.tries || 0), carried: true }));
    const taken = new Set(carry.map(c => c.t)), tasks = carry.slice();
    const need = Math.max(0, N - carry.length);
    for (const r of allocate(subs, need)) {
      const cand = bank(D, r.s.n).filter(t => !taken.has(t)).map(t => {
        const wk = D.weak[t] || 0, dn = D.done[t];
        const since = dn ? clamp(dayDiff(dn, today), 0, 20) : 12;       // kabhi nahi kiya: pehle
        return { t, sc: wk * 3 + since * 0.5 + (m.k === "revision" && dn ? 3 : 0) + Math.random() * 0.6, rev: !!dn };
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
  // Roz ka current affairs (web se): 5 khabar + 1 sawal. Din mein ek baar, phone par yaad.
  async function caBrief() {
    const D = load(); if (D.ca && D.ca.date === ymd()) return D.ca.text;
    if (typeof tavilyResults !== "function" || typeof ask !== "function") throw new Error("Web search ya AI abhi taiyar nahi.");
    const res = await tavilyResults("India current affairs today " + ymd() + " important news for competitive exams", 8, { topic: "news" });
    if (!res.length) throw new Error("Web se khabar nahi mili" + (typeof lastSearchError === "string" && lastSearchError ? ": " + lastSearchError : "."));
    const text = String(await ask("Tum competitive exam ke teacher ho. Diye gaye web results se hi, exam ke nazariye se 5 sabse zaroori taaza khabar likho: har ek 1-2 line saaf Hinglish mein. Phir 'Aaj ka sawal:' likhkar ek MCQ (4 options) aur uska jawab. Sirf plain text, bina markdown. Results mein jo nahi hai wo mat likho.", "Aaj: " + ymd() + "\n\n" + res.map((r, i) => (i + 1) + ". " + r.title + " (" + r.url + ")\n" + r.text).join("\n\n"), true)).trim();
    const D2 = load(); D2.ca = { date: ymd(), text }; save(D2); return text;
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
      return D.plan ? "🗓️ Aaj ka plan:\n" + D.plan.tasks.map(q => (q.st === "haan" ? "✅ " : "• ") + q.s + ": " + q.t + " (" + q.min + " min)").join("\n") + "\n\nCheck-in aur test: Saathi tab, Mera Din." : "Pehle Mera Din mein subject chuno.";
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
  const QSYS = "Tum competitive exam ke teacher ho. Sawal saaf Hinglish/Hindi mein, exam ke star ke. Har sawal ke 4 options, sirf ek sahi. Tareekh, aankde, naam pakke hon; pakka na ho to wo sawal mat likho. Sirf ek JSON array do, aur kuch nahi: [{\"t\":\"topic ka naam jaisa diya gaya\",\"q\":\"sawal\",\"o\":[\"a\",\"b\",\"c\",\"d\"],\"a\":0,\"e\":\"ek line mein vyakhya\"}]. \"a\" sahi option ka number (0 se 3).";
  function parseQs(raw, topics) {
    const s = String(raw || ""), a = s.indexOf("["), b = s.lastIndexOf("]"); let arr = [];
    if (a >= 0 && b > a) { try { arr = JSON.parse(s.slice(a, b + 1)); } catch (e) { arr = []; } }
    return (Array.isArray(arr) ? arr : []).map(x => ({ t: topics.includes(x && x.t) ? x.t : topics[0], q: String((x && x.q) || "").slice(0, 400), o: Array.isArray(x && x.o) ? x.o.map(v => String(v).slice(0, 160)).slice(0, 4) : [], a: Number.isInteger(x && x.a) ? x.a : -1, e: String((x && x.e) || "").slice(0, 240) }))
      .filter(x => x.q && x.o.length === 4 && x.a >= 0 && x.a < 4).slice(0, 15);
  }
  // test ke baad: kamzor topic badhao, mazboot ghatao (6); "haan" bola par test mein kamzor = shayad padha nahi (5)
  function grade(D, qs, picks, plan) {
    const by = {}; let c = 0;
    qs.forEach((q, i) => { const b = by[q.t] || (by[q.t] = { c: 0, t: 0 }); b.t++; if (picks[i] === q.a) { b.c++; c++; } });
    for (const [t, b] of Object.entries(by)) {
      const acc = b.c / b.t;
      if (acc < 0.5) D.weak[t] = (D.weak[t] || 0) + 2; else if (acc >= 0.8) D.weak[t] = Math.max(0, (D.weak[t] || 0) - 1);
    }
    D.mist = D.mist || [];
    qs.forEach((q, i) => {            // galti ki copy: galat sawal yaad rakho, sahi hone par hata do
      const k = D.mist.findIndex(m => m.q === q.q);
      if (picks[i] === q.a) { if (k >= 0) { D.mist[k].ok = (D.mist[k].ok || 0) + 1; if (D.mist[k].ok >= 2) D.mist.splice(k, 1); } }
      else if (k >= 0) D.mist[k].ok = 0; else D.mist.push({ t: q.t, q: q.q, o: q.o, a: q.a, e: q.e, ok: 0 });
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
    return { c, total: qs.length, by, flags };
  }

  // ---------- screen
  function card(k) {
    const { h, btn, toast } = k;
    let D = load(), qz = null;                       // qz: chal raha test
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
          h("div", { class: "js-bar" }, b("haan", "✅ Hua"), b("aadha", "🟡 Aadha"), b("nahi", "❌ Nahi"))));
      }
      w.append(h("div", { class: "js-bar" },
        btn("🔄 Naya plan", "ghost", () => { const keep = D.plan.tasks.filter(t => t.st); if (keep.length && !confirm("Kuch task mark ho chuke hain. Phir bhi naya plan?")) return; D.plan = makePlan(D, today()); save(D); draw(); }),
        btn("➕ Apna task", "ghost", () => { const s = prompt("Subject (jaise Maths):", D.subs[0] ? D.subs[0].n : ""); const t = s && prompt("Topic:"); if (s && t) { D.plan.tasks.push({ id: "m" + Date.now(), s: s.slice(0, 20), t: t.slice(0, 60), min: 30, q: 10, st: "", tries: 0 }); save(D); draw(); } })));
      const wk = Object.entries(D.weak).filter(([, v]) => v >= 1).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
      w.append(h("p", { class: "hint", text: "Kal ke liye: " + (wk.length ? "kamzor topic pehle: " + wk.join(", ") : "abhi koi khaas kamzor topic nahi") + (D.plan.tasks.some(t => t.st !== "haan") ? " · adhoore kaam kal aayenge." : ".") }));
      return w;
    }
    function testBox() {
      const w = h("div", { class: "js-card" }, h("h3", { text: "📝 Shaam ka test" }));
      if (qz && qz.res) {
        const r = qz.res;
        w.append(h("p", { class: "ban", text: "Number: " + r.c + "/" + r.total }));
        for (const [t, b] of Object.entries(r.by)) w.append(h("div", { class: "hint", text: (b.c / b.t >= 0.8 ? "💪 " : b.c / b.t < 0.5 ? "⚠️ " : "🙂 ") + t + ": " + b.c + "/" + b.t }));
        for (const f of r.flags) w.append(h("p", { class: f.k === "kam" ? "ban danger" : "hint", text: (f.k === "kam" ? "🔎 " : f.k === "ok" ? "👍 " : "✅ ") + f.m }));
        qz.qs.forEach((q, i) => { const ok = qz.picks[i] === q.a; w.append(h("div", { class: "js-item", style: "display:block" }, h("b", { text: (ok ? "✅ " : "❌ ") + q.q }), h("div", { class: "hint", text: "Sahi: " + q.o[q.a] + (q.e ? " · " + q.e : "") }))); });
        w.append(h("div", { class: "js-bar" }, btn("📝 Galat sawal Notebook mein", "ghost", () => { const wrong = qz.qs.map((q, i) => ({ q, i })).filter(x => qz.picks[x.i] !== x.q.a); if (window.mmTools) wrong.forEach(x => window.mmTools.addNote(x.q.q + "\nSahi: " + x.q.o[x.q.a] + (x.q.e ? "\n" + x.q.e : ""), x.q.t, "Galti")); toast(wrong.length + " sawal Notebook mein."); }), btn("Band karo", "ghost", () => { qz = null; draw(); })));
        return w;
      }
      if (qz && qz.busy) { w.append(h("p", { text: "⏳ AI aapke aaj ke topic par sawal bana raha hai…" })); return w; }
      if (qz && qz.qs) {
        qz.qs.forEach((q, i) => w.append(h("div", { class: "js-item", style: "display:block" }, h("b", { text: (i + 1) + ". " + (q.rep ? "🔁 " : "") + q.q }), h("div", { class: "hint", text: q.t }),
          ...q.o.map((o, j) => btn(o, qz.picks[i] === j ? "main" : "ghost", () => { qz.picks[i] = j; draw(); }, { style: "display:block;width:100%;text-align:left;margin-top:6px", "aria-pressed": String(qz.picks[i] === j) })))));
        const left = qz.qs.filter((_, i) => qz.picks[i] === undefined).length;
        w.append(h("div", { class: "js-bar" }, btn(left ? "Baaki " + left + " sawal" : "✅ Jama karo", "main", () => {
          if (left && !confirm(left + " sawal chhoote hain, ye galat ginenge. Jama karein?")) return;
          qz.res = grade(D, qz.qs, qz.picks, D.plan); D.tests.push({ date: today(), c: qz.res.c, total: qz.res.total, by: qz.res.by }); save(D); draw();
        }), btn("✖️ Chhodo", "ghost", () => { qz = null; draw(); })));
        return w;
      }
      w.append(h("p", { class: "hint", text: "Jo topic aaj hue ya aadhe hue, unhi par 8-15 sawal. Isse pata chalta hai ki sach mein samajh aaya ya nahi." }),
        h("div", { class: "js-bar" }, btn("▶️ Test shuru karo", "main", async () => {
          const tasks = (D.plan ? D.plan.tasks : []).filter(t => t.st === "haan" || t.st === "aadha"), use = tasks.length ? tasks : (D.plan ? D.plan.tasks : []);
          if (!use.length) { toast("Pehle plan banao."); return; }
          if (typeof ask !== "function" || (typeof hasAnyAiKey === "function" && !hasAnyAiKey())) { toast("Settings mein ek AI key daalo."); return; }
          const topics = [...new Set(use.map(t => t.t))], n = clamp(topics.length * 3, 8, 15), x = nextExam(D);
          qz = { busy: true }; draw();
          try {
            const raw = await ask(QSYS, "Exam: " + (x ? x.e.n : "competitive exam") + (D.past.length ? ". Pichhla nichod: " + D.past[D.past.length - 1].s : "") + ". Topic (subject: topic):\n" + use.map(t => t.s + ": " + t.t).join("\n") + "\nKul " + n + " sawal, har topic se barabar. Sirf JSON array.", true);
            const qs = parseQs(raw, topics);
            if (qs.length < 3) throw new Error("AI ne theek sawal nahi diye. Dobara try karo.");
            const old = (D.mist || []).filter(m => !qs.some(q => q.q === m.q)).slice(0, 3).map(m => ({ t: m.t, q: m.q, o: m.o, a: m.a, e: m.e, rep: true }));
            qz = { qs: qs.concat(old), picks: {} };
          } catch (e) { qz = null; toast("⚠️ " + (e.message || "AI nahi chala")); }
          draw();
        })));
      const last = D.tests[D.tests.length - 1];
      if (last) w.append(h("p", { class: "hint", text: "Pichhla test (" + last.date + "): " + last.c + "/" + last.total }));
      return w;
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
      b.append(h("h4", { text: "📚 Subject aur kitna zor" }));
      for (const s of Object.keys(TOPICS)) {
        const cur = D.subs.find(x => x.n === s);
        const sel = h("select", { "aria-label": s + " ka zor", style: "padding:6px;border-radius:10px" }, [["0", "nahi"], ["1", "halka"], ["2", "theek"], ["3", "zyada"]].map(([v, l]) => h("option", { value: v, text: l, selected: String(cur ? cur.w : 0) === v ? "selected" : null })));
        sel.onchange = () => { D.subs = D.subs.filter(x => x.n !== s); if (+sel.value) D.subs.push({ n: s, w: +sel.value }); save(D); };
        b.append(h("div", { class: "js-item" }, h("span", { text: s }), sel));
      }
      const hrs = h("input", { type: "number", min: 1, max: 12, step: 0.5, value: D.hrs, style: inp, "aria-label": "Roz kitne ghante" });
      const tm = h("input", { type: "time", value: D.tMor, style: inp, "aria-label": "Subah yaad dilane ka samay" }), tc = h("input", { type: "time", value: D.tChk, style: inp, "aria-label": "Shaam ke check-in ka samay" });
      b.append(h("h4", { text: "⏱️ Roz kitne ghante padhna hai" }), hrs, h("h4", { text: "🔔 Subah ka reminder / 🌙 shaam ka check-in" }), tm, tc,
        h("div", { class: "js-bar" }, btn("💾 Settings save", "main", () => { D.hrs = clamp(+hrs.value || 4, 1, 12); D.tMor = tm.value || "07:00"; D.tChk = tc.value || "21:00"; D.plan = D.plan && D.plan.tasks.some(t => t.st) ? D.plan : makePlan(D, today()); save(D); armDaily(D); toast("Save ho gaya."); draw(); })));
      const cs = h("input", { type: "text", placeholder: "Apna topic (subject: topic), jaise Maths: Trigonometry", maxlength: 80, style: inp });
      b.append(h("h4", { text: "➕ Apna topic jodo" }), cs, h("div", { class: "js-bar" }, btn("Jodo", "ghost", () => { const m = cs.value.split(":"); const s = (m[0] || "").trim(), t = (m.slice(1).join(":") || "").trim(); if (!s || !t) { toast("Aise likho: Maths: Trigonometry"); return; } (D.custom[s] = D.custom[s] || []).push(t.slice(0, 60)); if (!D.subs.some(x => x.n === s)) D.subs.push({ n: s, w: 2 }); save(D); toast("Jud gaya."); draw(); })));
      b.append(h("p", { class: "hint", text: "Ye sab sirf is phone par rehta hai. AI ko sirf test ke topic ke naam jaate hain." }));
      w.append(b); return w;
    }

    function draw() {
      const open = body.querySelector("details.acc[open]") !== null;
      ensureDay();
      D.rem = D.rem.filter(r => r.daily || r.at > Date.now() - 864e5);
      body.replaceChildren(head(), planBox(), testBox(), caBox(), remBox(), setBox());
      pushWidget();
      if (open) { const d = body.querySelector("details.acc"); if (d) d.open = true; }
    }
    box.addEventListener("toggle", () => { if (box.open) draw(); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { D = load(); if (!qz) draw(); } });
    draw();
    const q = new URLSearchParams(location.search), sec = q.get("din");
    if (sec) {
      box.open = true; draw();
      setTimeout(() => {
        box.scrollIntoView({ behavior: "smooth", block: "start" });
        if (q.get("say")) { let t = ""; try { t = (typeof Android !== "undefined" && Android.say) ? Android.say() : ""; } catch (e) { t = ""; } handleSay(t); }
        else if (sec === "rem") { const i = body.querySelector('input[placeholder^="jaise: kal"]'); if (i) { i.scrollIntoView({ block: "center" }); i.focus(); } }
        else if (sec === "exam") { const d = [...body.querySelectorAll("details.acc")].find(x => /Exam aur settings/.test(x.textContent)); if (d) { d.open = true; const i = d.querySelector('input[placeholder^="Exam ka naam"]'); if (i) { i.scrollIntoView({ block: "center" }); i.focus(); } } }
      }, 500);
    }
    return box;
  }

  window.mmDin = { card, chatIntent, remindNow, examNow, lookupExam, caBrief, retire, weekly, weeklyText, parseDate, parseExam, parseWhen, makePlan, rollover, grade, parseQs, mode, TOPICS, _fresh: fresh };
})();
