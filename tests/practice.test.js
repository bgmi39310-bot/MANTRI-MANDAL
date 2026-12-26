const test = require("node:test"), assert = require("node:assert/strict");
require("../bank.js"); require("../practice.js"); const P = globalThis.mmPractice, B = globalThis.mmBank;
const q = (s, t, extra = []) => [s, t, ["1", "2", "3", "4"], 0, ...extra];

test("chapter shabdon se; byaj wala % sawal byaj mein", () => {
  assert.equal(P.chapterOf(q("Maths", "10% वार्षिक ब्याज की दर से")), "ब्याज");
  assert.equal(P.chapterOf(q("Maths", "500 का 20 प्रतिशत")), "प्रतिशत");
  assert.equal(P.chapterOf(q("Reasoning", "एक कूट भाषा में")), "कोडिंग-डिकोडिंग");
});
test("file mein likha chapter bank se padhne par bana rahta hai", () => {
  const b = B.parse(JSON.stringify({ bank: 1, exam: "Kitaab", qs: [q("Maths", "सवाल", ["", "प्रतिशत"])] }));
  assert.equal(b.qs.length, 1); assert.equal(P.chapterOf(b.qs[0]), "प्रतिशत");
});
test("explain bank se practice aur test tak pahunchta hai", () => {
  const b = B.parse(JSON.stringify({ bank: 1, exam: "Kitaab", qs: [q("Maths", "500 का 20 प्रतिशत", ["", "", "100 आता है"])] }));
  assert.equal(b.qs[0][6], "100 आता है"); assert.equal(P.chapterOf(b.qs[0]), "प्रतिशत");
  assert.equal(B.choose(b.qs, "Maths", "प्रतिशत", 1, new Set())[0].e, "100 आता है");
});
test("index: kram wahi, dohre ek baar; number seema mein", () => {
  const banks = [{ exam: "a", qs: [q("Maths", "प्रतिशत 1"), q("Maths", "प्रतिशत 2")] }, { exam: "b", qs: [q("Maths", "प्रतिशत 1")] }];
  assert.deepEqual(P.index(banks).Maths.get("प्रतिशत").map(x => x[1]), ["प्रतिशत 1", "प्रतिशत 2"]);
  assert.equal(P.index(banks, "b").Maths.get("प्रतिशत").length, 1);
  assert.equal(P.clamp("51", 40), 40); assert.equal(P.clamp("", 40), 1);
});

test("AI jawab: aakhri 'उत्तर:' wala option", () => {
  const P = globalThis.mmPractice;
  assert.equal(P.aiAnswer("step 1\nउत्तर: B\nफिर से\nउत्तर: (C) 63 लीटर"), 2);
  assert.equal(P.aiAnswer("उत्तर: कोई नहीं"), -1);
});

test("AI jawab se SVG chitra alag", () => {
  const r = P.splitSvg("हल\n```svg\n<svg viewBox=\"0 0 4 3\"><line/></svg>\n```\nउत्तर: B");
  assert.equal(r.svgs.length, 1);
  assert.match(r.svgs[0], /xmlns=/);
  assert.equal(r.text, "हल\n\nउत्तर: B");
});

test("meri trick AI ke nirdesh mein judti hai", () => {
  assert.equal(P.withTrick("S", ""), "S");
  assert.match(P.withTrick("S", "a+b-ab/100"), /तरीका 1[\s\S]*तरीका 2[\s\S]*a\+b-ab\/100/);
});

test("repo mein badli trick phone par aati hai, warna phone wali rehti hai", () => {
  assert.equal(P.mergeTricks({ a: "old" }, { a: "new" }, { a: "old" }).a, "new");
  assert.equal(P.mergeTricks({ a: "mine" }, { a: "old" }, { a: "old" }).a, "mine");
  assert.equal(P.mergeTricks({}, { b: "x" }, {}).b, "x");
});
