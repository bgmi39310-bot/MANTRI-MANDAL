const test = require("node:test"), assert = require("node:assert");
const store = {}; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
require("../diagram.js"); require("../notes.js"); require("../chapter.js"); const C = globalThis.mmChapter;

test("calculator: sahi hal karta hai, kharab/khatarnak sutra nahi chalta", () => {
  assert.equal(C.calc("(22/7)*7*7*10"), 1540);
  assert.equal(C.calc("2^3 + sqrt(16) - 1"), 11);
  assert.equal(C.calc("√144 ÷ 12 × 3"), 3);
  assert.equal(C.calc("-2^2"), -4);
  assert.equal(C.calc("50% * 80"), 40);
  assert.equal(C.calc("12,500 + 500"), 13000);
  assert.ok(Math.abs(C.calc("pi*2") - 6.283185) < 1e-5);
  for (const bad of ["", "1/0", "alert(1)", "process.exit()", "2+", "((2)", "sqrt(-4)", "1;2", "a+1", "9".repeat(200)]) assert.ok(Number.isNaN(C.calc(bad)), bad);
});

test("solved example: sutra aur jawab milaye jaate hain; galat hataya jaata hai", () => {
  assert.equal(C.checkEg({ e: "(22/7)*7*7*10", av: "1540" }), "ok");
  assert.equal(C.checkEg({ e: "(22/7)*7*7*10", av: "1,540 वर्ग सेमी" }), "ok");
  assert.equal(C.checkEg({ e: "(22/7)*7*7*10", av: "1450" }), "bad");
  assert.equal(C.checkEg({ e: "", av: "5" }), "na");
  assert.equal(C.checkEg({ e: "abc", av: "5" }), "na");
  const r = C.verifyExamples([{ k: "eg", x: "ठीक", e: "6*7", av: "42" }, { k: "eg", x: "गलत", e: "6*7", av: "43" }, { k: "eg", x: "सूत्र नहीं", e: "", av: "" }, { k: "point", x: "p" }]);
  assert.equal(r.items.length, 3); assert.equal(r.dropped, 1); assert.equal(r.checked, 1); assert.equal(r.items[0].vf, 1); assert.equal(r.items[1].u, 1);
});

test("diagram ke aankde: samkon tribhuj aur aayat ka mel", () => {
  assert.equal(C.checkGeo({ t: "geo", s: "tri", rt: true, l: { a: "4 cm", b: "5 cm", c: "3 cm" } }), "ok");
  assert.equal(C.checkGeo({ t: "geo", s: "tri", rt: true, l: { a: "4 cm", b: "6 cm", c: "3 cm" } }), "bad");
  assert.equal(C.checkGeo({ t: "geo", s: "rect", l: { l: "12", w: "5", d: "13" } }), "ok");
  assert.equal(C.checkGeo({ t: "geo", s: "rect", l: { l: "12", w: "5", d: "14" } }), "bad");
  assert.equal(C.checkGeo({ t: "geo", s: "tri", l: { a: "x" } }), "ok");
  assert.equal(C.verifyExamples([{ k: "dg", d: { t: "geo", s: "tri", rt: true, l: { a: "4", b: "6", c: "3" } } }]).dropped, 1);
});

test("outline aur web-jaanch ke jawab padhna", () => {
  assert.equal(C.parseOutline('{"subtopics":[{"n":"परिचय","g":"क"},{"n":"प्रकार","g":"ख"},{"n":""}]}').length, 2);
  assert.equal(C.parseOutline('{"subtopics":[{"n":"एक"}]}').length, 0);
  assert.equal(C.parseOutline("kuch aur").length, 0);
  const v = C.parseVerdicts('[{"n":0,"v":"ok"},{"n":1,"v":"galat","fix":"सही तथ्य"},{"n":9,"v":"ok"},{"n":2,"v":"??"}]', 3);
  assert.deepEqual(Object.keys(v), ["0", "1", "2"]); assert.equal(v[2].v, "na");
  const items = [{ k: "point", ex: true, s: "Bhugol", x: "गंगा 2525 किमी लंबी है" }, { k: "point", ex: true, s: "Bhugol", x: "तथ्य 1857 में" }, { k: "point", ex: true, s: "Maths", x: "संख्या 1000" }, { k: "point", s: "Bhugol", x: "स्क्रीन का 1999" }, { k: "point", ex: true, s: "Bhugol", x: "तीसरा 2024" }];
  const picks = C.pickFacts(items, 8); assert.deepEqual(picks, [0, 1, 4]);
  const a = C.applyVerdicts(items, picks, { 0: { v: "ok" }, 1: { v: "galat", fix: "सही: 1858" }, 2: { v: "galat", fix: "" } });
  assert.equal(a.ok, 1); assert.equal(a.fixed, 1); assert.equal(a.dropped, 1); assert.equal(a.items.length, 4); assert.equal(a.items[1].x, "सही: 1858");
});

test("naksha: naam pehchaan aur autoDiagrams", () => {
  global.window = global; require("../indiamap.js"); require("../diagram.js");
  const I = global.mmIndia, D = global.mmDiagram;
  assert.equal(I.find("Ganga").n, "गंगा");
  assert.equal(I.find("बैलाडीला").n, "बैलाडीला (लौह अयस्क)");
  const sp = D.clean({ t: "map", n: ["गंगा", "कुछ नहीं", "thar"] });
  assert.deepEqual(sp.n, ["गंगा", "थार मरुस्थल"]);
  assert.equal(D.clean({ t: "map", n: ["xyz"] }), null);
  assert.ok(I.scan("गंगा और सोनिया").includes("गंगा") && !I.scan("सोनिया").includes("सोन"));
});

test("tayyar chitra (pic) aur dil ka template", () => {
  global.window = global; require("../figlib.js"); require("../diagram.js"); const N = require("../notes.js") || global.mmNotes;
  const D = global.mmDiagram;
  assert.equal(D.clean({ t: "pic", id: "heart" }).id, "heart");
  assert.equal(D.clean({ t: "pic", id: "nahi" }), null);
  const r = (global.mmNotes || N).autoDiagrams([{ s: "Biology", tp: "रक्त परिसंचरण", k: "point", x: "हृदय के कक्ष" }]);
  assert.ok(r.some(i => i.k === "dg" && i.d.t === "pic" && i.d.id === "heart"));
});
