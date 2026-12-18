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
