const test = require("node:test"), assert = require("node:assert");
global.window = {}; global.localStorage = { getItem: () => null, setItem() {} };
require("../jawab-din.js");
const M = global.window.mmDin;
const base = () => M._fresh();

test("yaad dilana: samay samajhna", () => {
  const now = new Date(2026, 11, 18, 10, 0, 0);
  const at = x => { const r = M.parseWhen(x, now); return r && new Date(r.at); };
  assert.equal(at("30 minute baad paani").getTime(), now.getTime() + 30 * 60000);
  assert.equal(at("2 ghante baad chai").getTime(), now.getTime() + 2 * 3600000);
  let d = at("shaam 6 baje Hindi revision"); assert.equal(d.getHours(), 18); assert.equal(d.getDate(), 18);
  d = at("kal subah 7:30 maths"); assert.equal(d.getDate(), 19); assert.equal(d.getHours(), 7); assert.equal(d.getMinutes(), 30);
  d = at("raat 10 baje"); assert.equal(d.getHours(), 22);
  d = at("subah 6 baje"); assert.equal(d.getDate(), 19);            // 10 baje ke baad subah 6 = kal
  assert.equal(M.parseWhen("roz shaam 5 baje padhai", now).daily, true);
  assert.equal(M.parseWhen("kuch bhi yaad dilana", now), null);
});

test("plan: kamzor topic pehle, bhoole kaam aage, exam paas to zyada task", () => {
  const D = base(); D.hrs = 4; D.weak["Percentage"] = 5; D.done["Number system"] = "2026-12-17";
  let p = M.makePlan(D, "2026-12-18");
  assert.ok(p.tasks.length >= 4 && p.tasks.length <= 6);
  assert.ok(p.tasks.some(t => t.t === "Percentage"));
  assert.ok(new Set(p.tasks.map(t => t.t)).size === p.tasks.length);   // koi topic do baar nahi
  D.carry = [{ s: "Reasoning", t: "Series", tries: 1 }];
  p = M.makePlan(D, "2026-12-18"); assert.equal(p.tasks[0].t, "Series"); assert.ok(p.tasks[0].carried);
  const soon = base(); soon.exams = [{ n: "SSC", d: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) }];
  assert.equal(M.mode(soon).k, "revision"); assert.ok(M.makePlan(soon, "2026-12-18").tasks.length > M.makePlan(base(), "2026-12-18").tasks.length - 1);
});

test("naya din: adhoore kaam aage (2 baar tak), kamzor badhta, hua hua mazboot", () => {
  const D = base();
  D.plan = { date: "2026-12-17", tasks: [{ s: "Maths", t: "A", st: "haan" }, { s: "Maths", t: "B", st: "nahi", tries: 0 }, { s: "GK/GS", t: "C", st: "aadha", tries: 2 }, { s: "Maths", t: "D", st: "" }] };
  D.weak.A = 2;
  assert.equal(M.rollover(D, "2026-12-18"), true);
  assert.equal(D.done.A, "2026-12-17"); assert.equal(D.weak.A, 1);
  assert.deepEqual(D.carry.map(c => c.t).sort(), ["B", "D"]);           // C teen baar ho chuka: chhoda
  assert.ok(D.weak.C > 0 && D.plan === null);
  assert.equal(M.rollover(D, "2026-12-18"), false);
});

test("test: sawal padhna, number, kamzor topic, 'haan' par jhooth pakadna", () => {
  const qs = M.parseQs('bla [{"t":"A","q":"1+1?","o":["1","2","3","4"],"a":1,"e":"jod"},{"t":"zzz","q":"x","o":["a","b"],"a":0},{"t":"B","q":"2+2?","o":["1","2","3","4"],"a":3}] end', ["A", "B"]);
  assert.equal(qs.length, 2);
  const D = base(), plan = { tasks: [{ t: "A", st: "haan" }, { t: "B", st: "haan" }] };
  const r = M.grade(D, qs, { 0: 1, 1: 0 }, plan);
  assert.equal(r.c, 1); assert.equal(r.total, 2);
  assert.ok(D.weak.B >= 2);
  assert.ok(r.flags.some(f => f.k === "kam" && f.t === "B")); assert.ok(r.flags.some(f => f.k === "pakka" && f.t === "A"));
});

test("exam ho gaya: hisaab hata, sirf nichod bacha", () => {
  const D = base(); D.exams = [{ n: "SSC", d: "2026-12-10" }, { n: "Bank", d: "2027-02-01" }];
  D.weak = { Percentage: 4, Series: 2, Algebra: 0.5 }; D.done = { Geometry: "2026-12-01" }; D.tests = [{ c: 6, total: 10 }, { c: 8, total: 10 }]; D.hist = [{ a: 1 }]; D.carry = [{ t: "X" }];
  assert.equal(M.retire(D, "2026-12-18"), true);
  assert.deepEqual(D.exams.map(e => e.n), ["Bank"]); assert.equal(D.tests.length + D.hist.length + D.carry.length, 0);
  assert.match(D.past[0].s, /SSC .*Test ka average 70%.*Kamzor tha: Percentage, Series.*Achha tha: Geometry/);
  assert.equal(M.retire(D, "2026-12-18"), false);
});

test("exam ki tareekh bolkar: 12 March, 12/03/2027, 15 din baad", () => {
  const now = new Date(2026, 11, 18);
  assert.equal(M.parseDate("SSC exam 12 March", now), "2027-03-12");           // saal nahi to agla aane wala
  assert.equal(M.parseDate("exam 12 march 2027", now), "2027-03-12");
  assert.equal(M.parseDate("bank pariksha 5/1/2027", now), "2027-01-05");
  assert.equal(M.parseDate("railway exam 40 din baad", now), "2027-01-27");
  assert.equal(M.parseDate("exam kab hai", now), null);
  const e = M.parseExam("mera SSC CGL exam 12 March ko hai", now);
  assert.equal(e.d, "2027-03-12"); assert.equal(e.n, "SSC CGL");
  assert.equal(M.parseExam("UPSC pariksha 20 june", now).n, "UPSC");
});

test("Mukhiya chat: exam, yaad dilana, web se tareekh (haan ke baad hi)", async () => {
  const store = {}; global.localStorage = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } };
  const soon = new Date(Date.now() + 40 * 86400000), ds = soon.getFullYear() + "-" + String(soon.getMonth() + 1).padStart(2, "0") + "-" + String(soon.getDate()).padStart(2, "0");
  assert.equal(M.chatIntent("aaj mausam kaisa hai"), null);                    // aam baat AI tak jaati hai
  let a = M.chatIntent("kal subah 7 baje maths yaad dilana"); assert.ok(a);
  assert.match(await a(), /Set/); assert.equal(JSON.parse(store["mm-din"]).rem.length, 1);
  assert.match(await M.chatIntent("40 din baad SSC CGL exam hai")(), /Exam joda/); assert.equal(JSON.parse(store["mm-din"]).exams.length, 1);
  global.tavilyResults = async () => [{ title: "SSC", url: "https://ssc.gov.in/x", text: "exam on " + ds, date: "" }];
  global.ask = async () => JSON.stringify({ d: ds, n: "UPSC Prelims", src: "https://upsc.gov.in", note: "pakki" });
  const r = await M.chatIntent("UPSC prelims exam date kya hai")();
  assert.match(r, /haan/); assert.equal(JSON.parse(store["mm-din"]).exams.length, 1);   // abhi joda nahi
  assert.match(await M.chatIntent("haan")(), /Joda/); assert.equal(JSON.parse(store["mm-din"]).exams.length, 2);
  global.ask = async () => JSON.stringify({ d: "", n: "X", src: "", note: "tareekh nahi" });
  assert.match(await M.chatIntent("NEET exam kab hai")(), /nahi mili/);
  delete global.tavilyResults; delete global.ask;
});

test("streak, galti ki copy, hafte ka review", () => {
  const D = base(), day = n => { const d = new Date(Date.now() - n * 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const mk = (n, sts) => ({ date: day(n), tasks: sts.map((st, i) => ({ id: "t" + i, s: i ? "Maths" : "GK/GS", t: "x" + i, min: 30, q: 5, st })) });
  D.plan = mk(2, ["haan", "haan", "nahi"]); M.rollover(D, day(1)); assert.equal(D.streak, 1);
  D.plan = mk(1, ["haan", "haan", "haan"]); M.rollover(D, day(0)); assert.equal(D.streak, 2);
  D.plan = mk(0, ["nahi", "nahi", "haan"]); M.rollover(D, day(-1)); assert.equal(D.streak, 0);
  const qs = [{ t: "x0", q: "Q1", o: ["a", "b", "c", "d"], a: 1, e: "" }];
  M.grade(D, qs, { 0: 0 }, null); assert.equal(D.mist.length, 1);
  M.grade(D, qs, { 0: 1 }, null); assert.equal(D.mist.length, 1);   // ek baar sahi: abhi rahega
  M.grade(D, qs, { 0: 1 }, null); assert.equal(D.mist.length, 0);   // do baar sahi: hat gaya
  const w = M.weekly(D); assert.equal(w.total, 9); assert.equal(w.done, 6);
  assert.match(M.weeklyText(w), /6\/9/);
});

test("syllabus: AI/manual se saaf, har topic alag, kam topic to nakaro", () => {
  const r = M.parseSyl('x {"subjects":{"Maths":["Percentage","Algebra","Percentage"],"Reasoning":["Series","Algebra"]},"src":"https://ssc.gov.in","note":"pakka"} y');
  assert.deepEqual(r.subjects.Maths, ["Percentage", "Algebra"]);
  assert.deepEqual(r.subjects.Reasoning, ["Series", "Algebra (Reasoning)"]);       // doosre subject mein wahi naam: alag pehchan
  assert.equal(r.src, "https://ssc.gov.in");
  assert.equal(M.parseSyl('{"subjects":{"Maths":["A","B"]}}').subjects, null);       // 3 se kam topic: bharosa nahi
  assert.equal(M.parseSyl("kuch nahi").subjects, null);
  const m = M.parseManual("Maths: Percentage, Algebra\nGeometry; Mensuration\nGK: Polity (Samvidhan)");
  assert.deepEqual(m.Maths, ["Percentage", "Algebra", "Geometry", "Mensuration"]); assert.deepEqual(m.GK, ["Polity (Samvidhan)"]);
  assert.equal(M.parseManual("   "), null);
  for (const [n, t] of Object.entries(M.TEMPLATES)) assert.ok(M.cleanSyl(t) && Object.keys(M.cleanSyl(t)).length >= 2, n);
});

test("syllabus: web se dhundna (Tavily + AI), na mile to error", async () => {
  global.tavilyResults = async () => [{ title: "SSC CGL syllabus", url: "https://ssc.gov.in/s", text: "Quant: percentage, algebra. Reasoning: series" }];
  global.ask = async () => JSON.stringify({ subjects: { Maths: ["Percentage", "Algebra"], Reasoning: ["Series"] }, src: "https://ssc.gov.in/s", note: "pakka" });
  const r = await M.lookupSyllabus("SSC CGL"); assert.equal(r.n, "SSC CGL"); assert.equal(r.subjects.Maths.length, 2);
  global.ask = async () => "pata nahi"; await assert.rejects(() => M.lookupSyllabus("SSC CGL"), /nahi nikle/);
  global.tavilyResults = async () => []; await assert.rejects(() => M.lookupSyllabus("SSC CGL"), /nahi mila/);
  delete global.tavilyResults; delete global.ask;
});

test("har exam ka alag syllabus: plan usi se, % bar, level badhna-ghatna", () => {
  const D = base(), future = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  D.exams = [{ n: "SSC CGL", d: future(40) }, { n: "Bank PO", d: future(200) }];
  M.saveSyl(D, "ssc cgl", { Maths: ["Percentage", "Algebra", "Mensuration"], Hindi: ["Vyakaran", "Sandhi"] }, "https://x", "2026-12-18");
  assert.deepEqual(Object.keys(D.syl), ["ssc cgl"]);                                   // naam jaisa likha waisa
  assert.equal(M.activeSyl(D).subjects.Maths.length, 3);                               // exam naam bada-chhota mile to bhi
  assert.deepEqual(D.plan.tasks.map(t => t.t).filter(t => !["Percentage", "Algebra", "Mensuration", "Vyakaran", "Sandhi"].includes(t)), []);   // plan mein syllabus ke bahar ka topic nahi
  D.exams[0].d = future(-1); D.exams.push({ n: "Railway", d: future(10) });          // ab agla exam Railway: uska syllabus nahi -> aam list
  assert.equal(M.activeSyl(D), null); assert.ok(M.makePlan(D, "2026-12-18").tasks.some(t => !["Percentage", "Algebra", "Mensuration", "Vyakaran", "Sandhi"].includes(t.t)));
  // % bar
  const E = base(); E.exams = [{ n: "A", d: future(30) }]; M.saveSyl(E, "A", { S: ["t1", "t2", "t3", "t4"] }, "", "2026-12-18");
  assert.equal(M.sylStats(E, E.syl.A).pct, 0);
  E.lvl.t1 = 2; E.lvl.t2 = 1; E.done.t3 = "2026-12-17";                                 // 100 + 60 + 25 + 0
  const s = M.sylStats(E, E.syl.A); assert.equal(s.pct, Math.round(185 / 4)); assert.equal(s.seen, 3); assert.deepEqual(s.subs.S.lv, [2, 1, 1]);
  // zor 0 wala subject plan mein nahi aata
  E.syl.A.subjects.T = ["u1", "u2"]; E.syl.A.w = { S: 0 }; E.plan = null;
  assert.ok(M.makePlan(E, "2026-12-18").tasks.every(t => t.s === "T"));
});

test("level: 2+ sawal par hi badlta hai, 80%+ upar, 50% se kam neeche; pichhla number yaad", () => {
  const D = base(), mk = (t, ok, n) => Array.from({ length: n }, (_, i) => ({ t, q: t + i, o: ["a", "b", "c", "d"], a: 0, e: "", f: null, ok: i < ok }));
  const run = (t, ok, n) => { const qs = mk(t, ok, n), picks = {}; qs.forEach((q, i) => { picks[i] = q.ok ? 0 : 1; }); return M.grade(D, qs, picks, null); };
  let r = run("Percentage", 3, 3); assert.equal(D.lvl.Percentage, 1); assert.deepEqual(r.up, [{ t: "Percentage", from: 0, to: 1 }]);
  run("Percentage", 3, 3); assert.equal(D.lvl.Percentage, 2);
  run("Percentage", 3, 3); assert.equal(D.lvl.Percentage, 2);                          // 2 se upar nahi
  r = run("Percentage", 0, 3); assert.equal(D.lvl.Percentage, 1); assert.equal(D.tlast.Percentage.c, 0); assert.equal(D.tlast.Percentage.t, 3);
  run("Series", 1, 2); assert.equal(D.lvl.Series, 0);                                  // 50%: wahi
  run("Algebra", 1, 1); assert.equal(D.lvl.Algebra, 0);                                // ek sawal: level nahi hilta
  assert.equal(M.lvl(D, "kabhi-nahi"), 0);
});

test("Hindi test ka prompt aur sawal: aakriti wale sawal bina aakriti ke nahi chalte", () => {
  assert.match(M.QSYS, /DEVANAGARI/); assert.match(M.QSYS, /level/i); assert.match(M.QSYS, /\"k\":\"pie\"/);
  const q = (extra, text) => Object.assign({ t: "A", q: text || "एक सवाल?", o: ["१", "२", "३", "४"], a: 1 }, extra);
  const pie = { k: "pie", title: "खर्च", u: "%", items: [{ l: "किराया", v: 40 }, { l: "खाना", v: 35 }, { l: "बचत", v: 25 }] };
  const raw = JSON.stringify([
    q({ f: pie }, "दी गई आकृति में खाने का हिस्सा कितना है?"),
    q({}, "दिए गए पाई चार्ट में किराया कितना है?"),                                     // chart ka zikr par chart nahi: hatao
    q({ f: { k: "pie", items: [{ l: "a", v: 1 }] } }, "दिए गए पाई चार्ट से?"),             // kharab chart: hatao
    q({}, "भारत की राजधानी क्या है?"),
    q({ f: { k: "script", html: "<img onerror=alert(1)>" } }, "सामान्य सवाल")             // anjaan prakar: chart nahi, par sawal rahega
  ]);
  const qs = M.parseQs(raw, ["A"]); assert.deepEqual(qs.map(x => !!x.f), [true, false, false]);
  assert.equal(qs[0].f.items.length, 3); assert.equal(qs[2].f, null);
});

test("aakriti: pie, bar, line, table, venn, tri sab ban-te hain aur AI ka text escape hota hai", () => {
  const ok = f => { const c = M.cleanFig(f); assert.ok(c, JSON.stringify(f)); const s = M.figStr(M.figNode(c)); assert.match(s, /^<(svg|div)/); return s; };
  let s = ok({ k: "pie", title: "T", u: "%", items: [{ l: "A", v: 50 }, { l: "B", v: 30 }, { l: "C", v: 20 }] }); assert.equal((s.match(/<path/g) || []).length, 3); assert.match(s, /A: 50%/);
  s = ok({ k: "bar", cats: ["2019", "2020"], series: [{ n: "पुरुष", v: [10, 20] }, { n: "महिला", v: [5, 8] }] }); assert.equal((s.match(/<rect/g) || []).length, 4 + 2);   // 4 bar + 2 legend
  s = ok({ k: "line", cats: ["a", "b", "c"], series: [{ n: "", v: [3, -1, 4] }] }); assert.match(s, /<polyline/);
  s = ok({ k: "table", cols: ["वर्ष", "बिक्री"], rows: [["2020", "50"], ["2021", "70"]] }); assert.match(s, /<table/); assert.equal((s.match(/<td/g) || []).length, 4);
  s = ok({ k: "venn", sets: ["A", "B"], r: ["10", "5", "7", "3"] }); assert.equal((s.match(/<circle/g) || []).length, 2);
  s = ok({ k: "venn", sets: ["A", "B", "C"], r: ["1", "2", "3", "4", "5", "6", "7", "8"] }); assert.equal((s.match(/<circle/g) || []).length, 3);
  s = ok({ k: "tri", pts: ["P", "Q", "R"], sides: ["5 सेमी", "", "7 सेमी"], angles: ["60°", "", ""] }); assert.match(s, /<polygon/); assert.match(s, /5 सेमी/);
  // galat aankde / bhari hui cheezein
  for (const bad of [null, "x", { k: "pie", items: [{ l: "a", v: -1 }, { l: "b", v: 2 }] }, { k: "bar", cats: ["a", "b"], series: [{ v: [1] }] }, { k: "bar", cats: ["a", "b"], series: [{ v: [1, null] }] },
    { k: "venn", sets: ["A", "B"], r: ["1"] }, { k: "table", cols: ["a"], rows: [["1"]] }, { k: "bar", cats: Array(12).fill("c"), series: [{ v: Array(12).fill(1) }, { v: Array(12).fill(1) }] }]) assert.equal(M.cleanFig(bad), null);
  const evil = M.cleanFig({ k: "pie", title: "<script>alert(1)</script>", items: [{ l: "\"><img src=x onerror=alert(1)>", v: 1 }, { l: "b", v: 1 }] });
  const es = M.figStr(M.figNode(evil)); assert.ok(!/<script|<img/.test(es)); assert.match(es, /&lt;script&gt;/);
});

test("sir ki PDF: Gemini ke jawab se items, kharab jawab par kuch nahi", () => {
  const r = M.parseSir('ok {"date":"2026-12-18","style":"Rajya aur economy par zor","items":[{"c":"Economy","t":"RBI repo","s":"RBI ne repo rate 5.25% rakha"},{"c":"","t":"Khel","s":"India jeeta"},{"c":"Rajya","t":"","s":"x"}]} bye');
  assert.equal(r.date, "2026-12-18"); assert.equal(r.items.length, 2); assert.equal(r.items[1].c, "Anya");   // bina t wala hata, khaali category = Anya
  assert.equal(M.parseSir('{"date":"kal","items":[{"c":"A","t":"t","s":"s"}]}').date, "");
  assert.equal(M.parseSir("PDF nahi padh paya"), null); assert.equal(M.parseSir('{"items":[]}'), null);
});

test("sir ka dhang seekhna: category ginti, AI ko jaane wala points aur profile", () => {
  const D = base(), t = new Date().toISOString().slice(0, 10), old = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  assert.equal(M.sirProfile(D).txt, ""); assert.equal(M.sirFacts(D, 5), "");
  M.addSir(D, { id: "a", date: old, from: "Sir", style: "purana", items: [{ c: "Polity", t: "Purani", s: "p" }] });
  M.addSir(D, { id: "b", date: t, from: "Sir", style: "Economy par zor", items: [{ c: "Economy", t: "RBI repo", s: "repo 5.25%" }, { c: "Economy", t: "GDP", s: "GDP 7%" }, { c: "Rajya", t: "Bihar yojana", s: "nayi yojana" }] });
  assert.equal(D.sir.n, 2); assert.equal(D.sir.items.length, 3);                   // 21 din se purani khabar hat gayi
  assert.deepEqual(D.sir.seen, ["a", "b"]);
  const p = M.sirProfile(D); assert.equal(p.cats[0], "Economy");
  assert.match(p.txt, /Economy \(2\)/); assert.match(p.txt, /RBI repo/); assert.match(p.txt, /Economy par zor/);
  const f = M.sirFacts(D, 10); assert.match(f, /Economy: RBI repo — repo 5\.25%/); assert.ok(!/Purani/.test(f));
  assert.equal(M.sirFacts(D, 1).split("\n").length, 1);
});

test("Telegram se PDF: sirf malik ki, sirf chune sir ki, ek hi PDF do baar nahi, galat jawab par ruk jao", async () => {
  const store = {}; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
  const D = base(); D.tg = { token: "123456789:AAH-abcdefghijklmnopqrstuvwxyz012345", who: "rakesh" }; localStorage.setItem("mm-din", JSON.stringify(D));
  const doc = (id, from) => ({ file_id: "f" + id, file_unique_id: "u" + id, file_name: id + ".pdf", mime_type: "application/pdf", file_size: 1000 });
  const upd = [
    { update_id: 10, message: { chat: { id: 7, type: "private" }, text: "/start" } },
    { update_id: 11, message: { chat: { id: 7, type: "private" }, document: doc(1), forward_origin: { type: "hidden_user", sender_user_name: "Rakesh Sir" } } },
    { update_id: 12, message: { chat: { id: 7, type: "private" }, document: doc(2), forward_origin: { type: "hidden_user", sender_user_name: "Kisi Aur" } } },
    { update_id: 13, message: { chat: { id: 99, type: "private" }, document: doc(3) } },                       // anjaan ka chat
    { update_id: 14, message: { chat: { id: 7, type: "private" }, document: { file_id: "z", file_unique_id: "uz", file_name: "a.docx", mime_type: "application/msword" } } }
  ];
  let gem = 0; global.getKeys = () => ["k"];
  global.fetch = async (url, o) => {
    if (/getUpdates/.test(url)) return { ok: true, json: async () => ({ ok: true, result: upd }) };
    if (/getFile/.test(url)) return { ok: true, json: async () => ({ ok: true, result: { file_path: "docs/x.pdf" } }) };
    if (/\/file\/bot/.test(url)) return { ok: true, arrayBuffer: async () => new TextEncoder().encode("%PDF-1.4 hi").buffer };
    if (/generativelanguage/.test(url)) { gem++; const b = JSON.parse(o.body); assert.equal(b.contents[0].parts[0].inline_data.mime_type, "application/pdf"); assert.equal(Buffer.from(b.contents[0].parts[0].inline_data.data, "base64").toString(), "%PDF-1.4 hi");
      return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ date: "2026-12-19", style: "Economy", items: [{ c: "Economy", t: "RBI", s: "repo" }] }) }] } }] }) }; }
    throw new Error("anjaan " + url);
  };
  let r = await M.tgSync(); assert.equal(r.added, 1); assert.equal(r.skipped, 1); assert.equal(gem, 1);
  let S = JSON.parse(store["mm-din"]); assert.equal(S.tg.chat, 7); assert.equal(S.tg.off, 15); assert.equal(S.sir.items[0].f, "Rakesh Sir"); assert.equal(S.sir.n, 1);
  r = await M.tgSync(); assert.equal(r.added, 0); assert.equal(gem, 1);                                         // wahi update dobara aaye to PDF dobara nahi padhi
  // Gemini limit: PDF ack nahi hoti, agli baar phir koshish
  S.tg.who = ""; S.sir = { items: [], cat: {}, n: 0, seen: [], styles: [] }; S.tg.off = 0; store["mm-din"] = JSON.stringify(S);
  const g0 = global.fetch; global.fetch = async (u, o) => /generativelanguage/.test(u) ? { ok: false, status: 429, json: async () => ({}) } : g0(u, o);
  r = await M.tgSync(); assert.equal(r.added, 0); assert.match(r.err, /limit/); assert.equal(JSON.parse(store["mm-din"]).tg.off, 11);   // update 11 ack nahi hui: agli baar wahi se shuru
  assert.equal(M.toB64(new TextEncoder().encode("abc").buffer), "YWJj");
  delete global.fetch; delete global.getKeys; global.localStorage = { getItem: () => null, setItem() {} };
});

test("galat sawal: wahi sawal nahi, naya roop; naya roop sahi hone par bhi galti sudharti hai", () => {
  const D = base(), O = { t: "Percentage", q: "200 ka 10% kitna?", o: ["10", "20", "30", "40"], a: 1, e: "10/100*200", f: null };
  // pehli baar galat
  M.grade(D, [Object.assign({}, O)], { 0: 0 }, null);
  assert.equal(D.mist.length, 1); assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(D.mist[0].d));
  // naya roop (mk = purane sawal ka text): sahi -> ok 1; fir galat -> ok 0, nayi entry nahi
  const V = { t: "Percentage", q: "300 ka 20% kitna?", o: ["30", "60", "90", "20"], a: 1, e: "", f: null, mk: O.q, rep: true };
  M.grade(D, [Object.assign({}, V)], { 0: 1 }, null); assert.equal(D.mist[0].ok, 1); assert.equal(D.mist.length, 1); assert.ok(D.mist[0].sh);
  M.grade(D, [Object.assign({}, V)], { 0: 0 }, null); assert.equal(D.mist[0].ok, 0); assert.equal(D.mist.length, 1);
  M.grade(D, [Object.assign({}, V)], { 0: 1 }, null); M.grade(D, [Object.assign({}, V)], { 0: 1 }, null);
  assert.equal(D.mist.length, 0);                                                                   // 2 baar sahi: galti ki copy se hat gayi
  // AI ke jawab mein "m": kaun se galti-concept ka naya sawal
  const raw = JSON.stringify([{ t: "Percentage", q: "q1", o: ["a", "b", "c", "d"], a: 0 }, { m: 0, t: "Percentage", q: "naya", o: ["a", "b", "c", "d"], a: 2 }, { m: 5, t: "Percentage", q: "bahar", o: ["a", "b", "c", "d"], a: 2 }]);
  assert.deepEqual(M.parseQs(raw, ["Percentage"], 1).map(q => q.mi), [-1, 0, -1]);
  assert.match(M.QSYS, /NAYA sawal/);
});

test("test settings: galat maan sahi ho jaate hain, topic kamzor/kam level pehle", () => {
  const D = base(); assert.deepEqual(M.testCfg(D), { src: "today", k: 3, per: 15, diff: "auto" });
  D.tcfg = { src: "syl", k: 99, per: "20", diff: "2" }; assert.deepEqual(M.testCfg(D), { src: "syl", k: 6, per: 20, diff: "2" });
  D.tcfg = { src: "x", k: 0, per: 7, diff: "9" }; assert.deepEqual(M.testCfg(D), { src: "today", k: 3, per: 15, diff: "auto" });
  assert.equal(M.testLvl(D, "t", { diff: "auto" }), 0); D.lvl.t = 2; assert.equal(M.testLvl(D, "t", { diff: "auto" }), 2); assert.equal(M.testLvl(D, "t", { diff: "0" }), 0);
  const E = base(), future = E.exams = [{ n: "A", d: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10) }];
  M.saveSyl(E, "A", { S: ["a1", "a2", "a3", "a4", "a5"] }, "", "2026-12-18");
  E.lvl = { a1: 2, a2: 2, a3: 1 }; E.weak = { a5: 3 }; E.tlast = { a4: { c: 1, t: 1, date: "2026-12-10" }, a5: { c: 1, t: 1, date: "2026-12-18" } };
  const p = M.pickTopics(E, { src: "syl", k: 3, per: 15, diff: "auto" }).map(x => x.t);
  assert.deepEqual(p, ["a5", "a4", "a3"]);           // level 0 mein kamzor a5 pehle, phir purana a4; level 1 wala a3
  assert.equal(M.pickTopics(E, { src: "syl", k: 6, per: 10, diff: "auto" }).length, 5);
});

test("sawal ki jaanch: ek se zyada jawab / galat key wale sawal hat jaate hain", () => {
  const qs = [0, 1, 2, 3].map(i => ({ q: "q" + i, o: ["a", "b", "c", "d"], a: 1 }));
  const v = M.parseVerdict('text [{"n":0,"a":1,"ok":true},{"n":1,"a":1,"ok":false},{"n":2,"a":3,"ok":true}] end');
  const r = M.applyVerdict(qs, v); assert.deepEqual(r.keep.map(q => q.q), ["q0", "q3"]); assert.equal(r.drop, 2); assert.equal(r.checked, 3);   // q3 ka nateeja nahi aaya: rakha
  assert.equal(M.parseVerdict("kuch nahi"), null); assert.equal(M.parseVerdict("[]"), null);
  assert.deepEqual(M.applyVerdict(qs, null), { keep: qs, drop: 0, checked: 0 });
  assert.match(M.VSYS, /ek se zyada/); assert.match(M.QSYS, /EK hi pakka sahi jawab/);
});

test("sir ki PDF seedhi file se: judti hai, wahi file dobara nahi, galat file mana", async () => {
  const store = {}; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
  localStorage.setItem("mm-din", JSON.stringify(base())); global.getKeys = () => ["k"];
  let gem = 0, body = null;
  global.fetch = async (url, o) => { gem++; body = JSON.parse(o.body);
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ date: new Date(Date.now() - 864e5).toLocaleDateString("en-CA"), style: "Revision", items: [{ c: "Revision", t: "WHO-IRCH", s: "Jaipur, 14-17 Sept; 2025 mein Ghaziabad" }] }) }] } }] }) }; };
  const file = { name: "ca.pdf", type: "application/pdf", size: 100, arrayBuffer: async () => new TextEncoder().encode("%PDF-1.4 hi").buffer };
  let r = await M.sirFile(file); assert.equal(r.added, 1); assert.equal(gem, 1);
  assert.equal(body.contents[0].parts[0].inline_data.mime_type, "application/pdf");
  assert.match(M.sirFacts(JSON.parse(store["mm-din"]), 5), /WHO-IRCH/);
  r = await M.sirFile(file); assert.equal(r.dup, true); assert.equal(gem, 1);
  await assert.rejects(() => M.sirFile({ name: "a.docx", type: "application/msword", size: 10 }), /PDF/);
  await assert.rejects(() => M.sirFile({ name: "b.pdf", type: "application/pdf", size: 20e6 }), /bahut badi/);
});

test("Hindi jaanch: Roman (Hinglish) sawal pakde jaate hain, Hindi/formula wale nahi; ek call mein 20+ sawal bachte hain", () => {
  assert.equal(M.isHi({ q: "एक वर्ग का क्षेत्रफल 576 वर्ग सेमी है। उसका परिमाप कितना होगा?" }), true);
  assert.equal(M.isHi({ q: "यदि x² + y² = 25 और xy = 12 हो, तो (x + y) का मान क्या होगा?" }), true);
  assert.equal(M.isHi({ q: "ek varg ka kshetrafal 576 varg centimetre hai. is varg ka parimap kitna hoga?" }), false);
  const raw = JSON.stringify(Array.from({ length: 28 }, (_, i) => ({ q: "प्रश्न " + i, o: ["क", "ख", "ग", "घ"], a: 1, t: "x" })));
  assert.equal(M.parseQs(raw, ["x"], 0).length, 28);        // pehle 15 par kat jaata tha
});

test("360 revision: jawab padhna, kharab entries chhodna, sawal-text mein vidyarthi ka jawab", () => {
  const raw = "```json\n" + JSON.stringify([{ n: 1, c: "अवधारणा", w: ["a", "b", "c", "d", "e"], f: ["तथ्य"], t: "ट्रिक", g: "वजह", v: ["सवाल"] }, { n: 9, c: "बाहर" }, { n: 0 }, "x"]) + "\n```";
  const r = M.parseRev(raw, 3); assert.deepEqual(Object.keys(r), ["1"]); assert.equal(r[1].w.length, 4);
  const qs = [{ t: "a", q: "प्र0", o: ["1", "2", "3", "4"], a: 0 }, { t: "b", q: "प्र1", o: ["1", "2", "3", "4"], a: 2 }];
  const t = M.revText(qs, { 1: 3 }, [0, 1]); assert.match(t, /Sawal 1 .*\nOptions.*\nSahi: 2\) 3\nVidyarthi ne chuna: 3\) 4/); assert.match(t, /Vidyarthi ne chuna: kuch nahi/);
});

test("web jaanch: jawab ka faisla, tathya-wise nishaan, kharab entry chhodna", () => {
  const raw = JSON.stringify([{ n: 0, a: "galat", fix: "जयपुर", c: "ok", f: ["ok", "galat", "xyz"], fx: ["", "सही तथ्य", ""], s: [1, 2] }, { n: 7, a: "ok" }, null]);
  const r = M.parseChk(raw, 2); assert.deepEqual(Object.keys(r), ["0"]); assert.equal(r[0].a, "galat"); assert.deepEqual(r[0].f, ["ok", "galat", "na"]); assert.equal(r[0].fx[1], "सही तथ्य");
  const qs = [{ q: "प्र", o: ["1", "2", "3", "4"], a: 1 }];
  const t = M.chkText(qs, { 0: { c: "अवधारणा", f: ["तथ्य क", "तथ्य ख"] } }, { 0: [{ title: "T", url: "https://x.gov.in/a", text: "पाठ" }] }, [0]);
  assert.match(t, /Diya gaya sahi jawab: 2/); assert.match(t, /1\. तथ्य ख/); assert.match(t, /1\. T \(https:\/\/x\.gov\.in\/a\)/);
});

test("gol mez: code khud hal karke galat key pakadta hai", () => {
  const g = { p: ["A", "B", "C", "X", "Y", "Z"], face: "in", r: [["R", "Z", "X", 2], ["R", "X", "B", 2], ["R", "A", "B", 1], ["L", "C", "Y", 2]], ask: ["between", "C", "B", "L"] };
  const q = a => ({ q: "गोल मेज पर बैठे हैं", o: ["एक", "दो", "तीन", "चार"], a, g });
  assert.equal(M.seatOk(q(1)), true);
  assert.equal(M.seatOk(q(0)), false);
  assert.equal(M.seatOk({ ...q(1), g: { ...g, r: g.r.slice(0, 2) } }), false);   // ek se zyada jawab
});
