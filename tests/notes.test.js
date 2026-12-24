const test = require("node:test"), assert = require("node:assert"), { execFileSync } = require("node:child_process"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const store = {}; global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
require("../diagram.js"); require("../notes.js"); const N = globalThis.mmNotes;

test("subject: naam ke alag roop ek hi subject mein", () => {
  assert.equal(N.canonSubj("Geography"), "Bhugol"); assert.equal(N.canonSubj("भूगोल"), "Bhugol"); assert.equal(N.canonSubj("Biology"), "Biology");
  assert.equal(N.canonSubj("Polity (Samvidhan)"), "Polity"); assert.equal(N.canonSubj("kuch aur"), "Anya"); assert.equal(N.canonSubj("Science: Chemistry"), "Chemistry");
});

test("pehle se save point dobara nahi: shabd thode badle to bhi", () => {
  assert.ok(N.isDup("गंगा भारत की सबसे लंबी नदी है", "गंगा भारत की सबसे लंबी नदी है।"));
  assert.ok(N.isDup("Ganga is the longest river of India", "India's longest river is Ganga"));
  assert.ok(!N.isDup("गंगा की लंबाई 2525 किमी है", "यमुना की लंबाई 1376 किमी है"));
  assert.ok(!N.isDup("Percentage = x/100", "Ratio = a:b"));
  assert.ok(N.isDup("a b", "A  B"));                            // bahut chhota text: sirf barabar hone par
  assert.ok(!N.isDup("a b", "a c"));
  assert.ok(N.sameTopic("Bharat ki nadiyan", "Nadiyan Bharat ki")); assert.ok(!N.sameTopic("Bharat ki nadiyan", "Bharat ke parvat"));
});

test("merge: sahi subject ki PDF, topic milta ho to wahi, dup chhodo, trick/naqsha alag", () => {
  const S = N.fresh();
  let r = N.merge(S, [
    { s: "Bhugol", tp: "Bharat ki nadiyan", k: "point", x: "गंगा भारत की सबसे लंबी नदी है" },
    { s: "Biology", tp: "Koshika", k: "point", x: "माइटोकॉन्ड्रिया कोशिका का पावरहाउस है" },
    { s: "Maths", tp: "Percentage", k: "trick", x: "10% निकालने के लिए दशमलव एक अंक बाएँ खिसकाओ" },
    { s: "Geography", tp: "Nadiyan Bharat ki", k: "point", x: "यमुना गंगा की सबसे बड़ी सहायक नदी है" },
    { s: "Bhugol", tp: "Bharat ki nadiyan", k: "point", x: "गंगा भारत की सबसे लंबी नदी है।" }          // dup
  ], "2026-12-19");
  assert.equal(r.added.length, 4); assert.equal(r.dup.length, 1);
  assert.deepEqual(Object.keys(S.subs).sort(), ["Bhugol", "Biology", "Maths"]);
  assert.equal(Object.keys(S.subs.Bhugol.topics).length, 1); assert.equal(S.subs.Bhugol.topics["Bharat ki nadiyan"].pts.length, 2);   // naya point usi topic mein
  // doosre din wahi reel: kuch naya nahi, ek naya
  r = N.merge(S, [{ s: "Bhugol", tp: "Bharat ki nadiyan", k: "point", x: "यमुना गंगा की सबसे बड़ी सहायक नदी है" }, { s: "Bhugol", tp: "Bharat ki nadiyan", k: "point", x: "सिंधु नदी तिब्बत से निकलती है" }], "2026-12-20");
  assert.equal(r.added.length, 1); assert.equal(r.dup.length, 1);
  assert.equal(N.merge(S, [{ s: "Bhugol", tp: "t", k: "point", x: "" }]).added.length, 0);
  assert.equal(N.merge(S, [{ s: "???", tp: "", k: "ajeeb", x: "kuch" }]).added[0].s, "Anya");
  const idx = N.indexText(S); assert.match(idx, /Bhugol:/); assert.match(idx, /Bharat ki nadiyan/); assert.ok(N.indexText(S, 40).length <= 40);
});

test("AI ka jawab: kharab ho to null, naqshe ka dabba theek, bahar ka screenshot number hata", () => {
  assert.equal(N.parseAI("kuch nahi", 2), null);
  const r = N.parseAI('x{"items":[{"s":"भूगोल","tp":"Nadiyan","k":"point","x":"गंगा"},{"s":"Bhugol","tp":"Map","k":"fig","x":"भारत का नक्शा","i":1,"b":[0.1,0.2,2,0.5]},{"s":"Bhugol","k":"fig","x":"bahar","i":7,"b":[0,0,1,1]},{"s":"Maths","k":"trick","x":""}],"skip":""}y', 2);
  assert.equal(r.items.length, 2); assert.equal(r.items[0].s, "Bhugol");
  assert.deepEqual(r.items[1].b.map(v => Math.round(v * 100) / 100), [0.1, 0.2, 0.9, 0.5]);                      // dabba tasveer ke andar hi
  assert.deepEqual(N.parseAI('{"items":[],"skip":"timepass reel"}', 1), { items: [], skip: "timepass reel" });
});

test("PDF: sahi dhanche ki, poppler padh sake", t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rn-"));
  try { execFileSync("convert", ["-size", "124x175", "xc:white", "-fill", "blue", "-draw", "rectangle 10,10 100,60", path.join(dir, "a.jpg")]); } catch (e) { return t.skip("convert nahi hai"); }
  const jpg = new Uint8Array(fs.readFileSync(path.join(dir, "a.jpg"))), pdf = N.makePdf([{ jpeg: jpg, w: 124, h: 175 }, { jpeg: jpg, w: 124, h: 175 }, { jpeg: jpg, w: 124, h: 175 }]);
  fs.writeFileSync(path.join(dir, "o.pdf"), pdf); assert.equal(Buffer.from(pdf.slice(0, 5)).toString(), "%PDF-");
  let info; try { info = execFileSync("pdfinfo", [path.join(dir, "o.pdf")]).toString(); } catch (e) { return t.skip("pdfinfo nahi hai"); }
  assert.match(info, /Pages:\s+3/); assert.match(info, /595(\.\d+)? x 842/);
  execFileSync("pdftoppm", ["-r", "40", "-png", "-f", "1", "-l", "1", path.join(dir, "o.pdf"), path.join(dir, "p")]); assert.ok(fs.readdirSync(dir).some(f => /^p-.*\.png$/.test(f)));
});

test("table: text mein, nayi rows hi judti hain, kharab table mana", () => {
  const S = N.fresh(), rows = [["विटामिन", "वैज्ञानिक नाम", "रोग"], ["A", "रेटिनॉल", "रतौंधी"], ["B1", "थायमिन", "बेरी-बेरी"]];
  let r = N.merge(S, [{ s: "Biology", tp: "विटामिन", k: "tbl", x: "प्रमुख विटामिन", r: rows }], "2026-12-20"); assert.equal(r.added.length, 1);
  assert.equal(S.subs.Biology.topics["विटामिन"].pts[0].r.length, 3);
  r = N.merge(S, [{ s: "Biology", tp: "विटामिन", k: "tbl", x: "प्रमुख विटामिन", r: rows }], "2026-12-20"); assert.equal(r.added.length, 0); assert.equal(r.dup.length, 1);   // wahi table dobara
  r = N.merge(S, [{ s: "Biology", tp: "विटामिन", k: "tbl", x: "और विटामिन", r: rows.concat([["C", "एस्कॉर्बिक अम्ल", "स्कर्वी"]]) }], "2026-12-20");
  assert.equal(r.added.length, 1); assert.deepEqual(S.subs.Biology.topics["विटामिन"].pts[1].r, [rows[0], ["C", "एस्कॉर्बिक अम्ल", "स्कर्वी"]]);          // sirf nayi row
  assert.match(N.indexText(S), /table: A, B1.*table: C/);
  const p = N.parseAI(JSON.stringify({ items: [{ s: "Biology", tp: "x", k: "tbl", x: "t", r: [["a", "b"], ["1", "2"]] }, { s: "Biology", tp: "x", k: "tbl", x: "bad", r: [["only"]] }, { s: "Maths", tp: "t", k: "trick", x: "ट्रिक", ai: true }] }), 1);
  assert.equal(p.items.length, 2); assert.equal(p.items[1].ai, true);
});

test("sar topic ke sabse upar, ek hi baar; alag lagne wali screens 'same' nahi maani jaati", () => {
  const S = N.fresh();
  N.merge(S, [{ s: "Biology", tp: "विटामिन", k: "point", x: "विटामिन A की कमी से रतौंधी होती है" }, { s: "Biology", tp: "विटामिन", k: "sum", x: "विटामिन शरीर के लिए ज़रूरी सूक्ष्म पोषक तत्व हैं" }], "2026-12-20");
  assert.equal(S.subs.Biology.topics["विटामिन"].pts[0].k, "sum");
  const r = N.merge(S, [{ s: "Biology", tp: "विटामिन", k: "sum", x: "कुछ और सार जो बिल्कुल अलग शब्दों में है यहाँ" }], "2026-12-20"); assert.equal(r.added.length, 0);
  const a = Array.from({ length: 1024 }, (_, i) => (i % 7) * 30), b = a.map((x, i) => (i < 300 ? x + 40 : x));   // thoda alag layout
  assert.equal(N.sameShot(a, a.slice()), true); assert.equal(N.sameShot(a, b), false);
});

test("diagram spec: sahi ban jaata hai, kharab/andhadhund mana, SVG/code kabhi nahi", () => {
  const D = globalThis.mmDiagram;
  assert.deepEqual(D.clean({ t: "flow", n: ["a", "b", "c"], h: "H" }), { t: "flow", h: "H", n: ["a", "b", "c"] });
  assert.equal(D.clean({ t: "flow", n: ["sirf ek"] }), null);
  assert.equal(D.clean({ t: "cycle", n: ["a", "b"] }), null);                       // chakra mein kam se kam 3
  assert.equal(D.clean({ t: "svg", n: ["<script>"] }), null);
  assert.equal(D.clean({ t: "geo", s: "hexagon" }), null);
  assert.deepEqual(D.clean({ t: "geo", s: "tri", rt: 1, l: { a: "4 cm", "<bad>": "x", c: "3 cm" } }).l, { a: "4 cm", c: "3 cm" });
  assert.equal(D.clean({ t: "venn", s: ["A", "B"], i: ["x", "y", "z"] }).i.length, 3);
  assert.equal(D.clean({ t: "venn", s: ["A", "B", "C"], i: ["x"] }).i.length, 7);
  assert.equal(D.clean({ t: "pie", v: [["a", 1], ["b", -2]] }), null);              // negative/ek hi valid -> mana
  assert.equal(D.clean({ t: "pie", v: [["a", "30"], ["b", 70]] }).v[0][1], 30);
  assert.ok(D.clean({ t: "tree", r: "jad", c: [{ n: "a", c: [{ n: "b" }] }, { n: "c" }] }));
  assert.equal(D.clean({ t: "tree", r: "jad", c: [] }), null);
  assert.equal(D.clean({ t: "time", n: [["1857", "x"]] }), null);
  const p = N.parseAI(JSON.stringify({ items: [{ s: "Biology", tp: "x", k: "dg", x: "जल चक्र", d: { t: "cycle", n: ["a", "b", "c"] } }, { s: "Biology", tp: "x", k: "dg", x: "bad", d: { t: "cycle", n: ["a"] } }, { s: "Biology", tp: "x", k: "point", x: "अतिरिक्त बात", ex: true }] }), 1);
  assert.equal(p.items.length, 2); assert.equal(p.items[0].d.t, "cycle"); assert.equal(p.items[1].ex, true);
  const S = N.fresh(); N.merge(S, p.items, "2026-12-20");
  const pts = S.subs.Biology.topics.x.pts; assert.equal(pts[0].dg.t, "cycle"); assert.equal(pts[1].ex, 1);
});

test("lesson ki PDF ka naam: Hindi naam rehta hai, kharab chinh hatte hain", () => {
  assert.equal(N.lessonFile("Biology", "विटामिन"), "Biology - विटामिन.pdf");
  assert.equal(N.lessonFile("Bhugol", "भारत की नदियाँ: गंगा/यमुना?"), "Bhugol - भारत की नदियाँ गंगायमुना.pdf");
  assert.ok(N.lessonFile("Maths", "x".repeat(200)).length <= 75);
});

// ---- geom.js: Maths aakritiyan ----
test("geom: har aakriti ban jaati hai aur koi point NaN nahi", () => {
  global.window = undefined; delete require.cache[require.resolve("../geom.js")]; require("../geom.js"); const G = globalThis.mmGeom;
  assert.ok(G.ids().length >= 50);
  for (const id of G.ids()) { const f = G.build(id); assert.ok(G.F[id].cap && G.F[id].t, id); for (const k in f.p) assert.ok(f.p[k].every(Number.isFinite), id + "." + k); }
});
test("geom: ganit sahi (3-4-5, 30-60-90, bisector, centroid 2:1)", () => {
  const G = globalThis.mmGeom, near = (a, b) => Math.abs(a - b) < 1e-6;
  let f = G.build("tri_right"); assert.ok(near(G.dist(f.p.A, f.p.C), 5));
  f = G.build("tri_30_60_90"); assert.ok(near(G.angD(f.p.B, f.p.C, f.p.A), 30) && near(G.angD(f.p.B, f.p.A, f.p.C), 60));
  f = G.build("tri_bisector"); assert.ok(near(G.dist(f.p.B, f.p.D) / G.dist(f.p.D, f.p.C), G.dist(f.p.A, f.p.B) / G.dist(f.p.A, f.p.C)));
  f = G.build("tri_centroid"); assert.ok(near(G.dist(f.p.A, f.p.G), 2 * G.dist(f.p.G, f.p.D)));
  f = G.build("circ_tan_sec"); assert.ok(near(G.dist(f.p.P, f.p.T) ** 2, G.dist(f.p.P, f.p.A) * G.dist(f.p.P, f.p.B)));
  f = G.build("circ_chords_int"); assert.ok(near(G.dist(f.p.A, f.p.P) * G.dist(f.p.P, f.p.B), G.dist(f.p.C, f.p.P) * G.dist(f.p.P, f.p.D)));
  f = G.build("circ_cyclic"); assert.ok(near(G.angD(f.p.D, f.p.A, f.p.B) + G.angD(f.p.B, f.p.C, f.p.D), 180));
  f = G.build("circ_angle_centre"); assert.ok(near(G.angD(f.p.A, f.p.O, f.p.B), 2 * G.angD(f.p.A, f.p.P, f.p.B)));
  f = G.build("tri_alt_right"); assert.ok(near(G.dist(f.p.B, f.p.D) ** 2, G.dist(f.p.A, f.p.D) * G.dist(f.p.D, f.p.C)));
  f = G.build("circ_two_sec"); assert.ok(near(G.dist(f.p.P, f.p.A) * G.dist(f.p.P, f.p.B), G.dist(f.p.P, f.p.C) * G.dist(f.p.P, f.p.D)));
});
test("geom: trikonmiti ka keyword shabd ke andar nahi pakadta; nayi aakritiyan maujood", () => {
  const F = globalThis.mmGeom.F, hit = s => Object.keys(F).filter(k => F[k].kw.test(s));
  for (const s of ["cost price", "single", "business", "घनमूल", "cube root"]) assert.deepEqual(hit(s), [], s);
  assert.ok(hit("sinθ और cos").includes("trig_ratios"));
  for (const id of ["trig_identities", "trig_table", "cylinder", "cone", "cube", "solid_tent"]) assert.ok(F[id], id);
  assert.ok(hit("घन का आयतन").includes("cube") && hit("शंकु का छिन्नक").join() === "frustum");
});
test("har point ke saath vyakhya aur apna chitra; galat bindu wala chitra hata diya jaata hai", () => {
  require("../diagram.js");
  const item = d => ({ s: "Maths", tp: "त्रिभुज की माध्यिकाएँ एवं केन्द्रक", k: "point", x: "एक माध्यिका क्षेत्रफल आधा करती है", w: "आधार बराबर, ऊँचाई एक", d });
  const good = { t: "tf", b: "tri", s: [["A", "D"]], f: [["A", "B", "D", "S/2"], ["A", "D", "C", "S/2"]] };
  const r = N.parseAI(JSON.stringify({ items: [item(good), item({ t: "tf", b: "tri", s: [["A", "Z"]] }), item({ t: "tf", b: "__proto__" })] }), 0);
  assert.equal(r.items[0].w, "आधार बराबर, ऊँचाई एक"); assert.equal(r.items[0].d.t, "tf");
  assert.ok(!r.items[1].d && !r.items[2].d);
  assert.equal(N.autoDiagrams(r.items).length, 3);          // alag se aam chitra nahi judta
  const S = N.fresh(); N.merge(S, [r.items[0]], "2026-12-24");
  const p = S.subs.Maths.topics[r.items[0].tp].pts[0]; assert.ok(p.w && p.dg);
});
