const test = require("node:test"), assert = require("node:assert");
require("../figures.js");
const F = globalThis.mmFig;
const tri = (deg, C) => ({ points: { A: [0, 0], B: [129, 0], C }, lines: [["A", "B"], ["B", "C"]], angles: [{ at: deg, from: "A", to: "C", deg: 30 }], lengths: [{ a: "A", b: "B", len: 129 }] });
test("sahi naap ka chitra banta hai, galat jagah ka kon pakda jata hai", () => {
  assert.deepEqual(F.draw(tri("B", [0, 74.48])).errors, []);
  assert.equal(F.draw(tri("A", [0, 74.48])).errors.length, 1);
});
test("FIG line jawab se alag", () => {
  const r = F.split('hal\nFIG: {"chart":"pie","labels":["a","b"],"values":[1,3]}\nउत्तर: B');
  assert.equal(r.text, "hal\n\nउत्तर: B");
  assert.match(F.draw(r.specs[0]).svg, /90°/);
});
test("thos aakritiyan", () => { for (const s of ["cylinder", "cone", "sphere", "hemisphere", "cuboid"]) assert.match(F.draw({ solid: s, r: 7, h: 10 }).svg, /<svg/); });

test("ghadi, venn, line graph, chhinnak", () => {
  assert.match(F.draw({ clock: "3:40" }).svg, /कोण 130°/);
  assert.equal(F.draw({ clock: "3:75" }).errors.length, 1);
  assert.match(F.draw({ venn: ["a", "b"], regions: { AB: 3 } }).svg, />3</);
  for (const s of [{ chart: "line", labels: ["x", "y"], values: [1, 2] }, { solid: "frustum", R: 14, r: 7, h: 10 }, { solid: "cone+hemisphere", r: 7, h: 10 }]) assert.match(F.draw(s).svg, /<svg/);
});

test("sharten jaanchi jaati hain: sparsh, vritt par bindu, samantar, barabar", () => {
  const p = { O: [0, 0], A: [0, 5], B: [8, 5], C: [0, 9], D: [8, 9] };
  assert.deepEqual(F.draw({ points: p, circles: [{ c: "O", r: 5, on: ["A"], touch: [["A", "B"]] }], parallel: [[["A", "B"], ["C", "D"]]], equal: [[["A", "B"], ["C", "D"]]] }).errors, []);
  assert.equal(F.draw({ points: p, circles: [{ c: "O", r: 3, on: ["A"], touch: [["A", "B"]] }], perp: [[["A", "B"], ["C", "D"]]] }).errors.length, 3);
});

require("../chaprules.js");
test("chapter ki sharten aur naye chitra", () => {
  assert.match(globalThis.mmRules.rules("Height Distance"), /उन्नयन/);
  assert.match(globalThis.mmRules.rules("कैलेंडर (Calendar)"), /400/);
  assert.doesNotMatch(globalThis.mmRules.rules("Average"), /400/);
  for (const s of [{ alligation: { cheap: 20, dear: 30, mean: 26 } }, { seat: "circle", names: ["A", "B", "C"] }, { seat: "row", names: ["A", "B"] }, { family: [{ n: "A", g: "m", row: 0, col: 0 }, { n: "B", row: 1, col: 0 }], links: [["A", "B", "child"]] }, { chart: "hist", labels: ["0-10"], values: [4] }]) assert.deepEqual(F.draw(s).errors, []);
  assert.equal(F.draw({ alligation: { cheap: 20, dear: 30, mean: 36 } }).errors.length, 1);
  assert.equal(F.draw({ solid: "cone", r: 7, h: 24, l: 30 }).errors.length, 1);
});

test("AI ka tedha-medha data bhi padha jata hai, uttar nahi kat-ta", () => {
  for (const t of ['FIG: {"points":{"A":[0,0],"B":[40√3,0],"C":[0,120/3],},} ', '**FIG:** {"points":{"A":{"x":"0","y":0},"B":[40*sqrt(3),0] // aadhaar\n}}', '```json\n{"chart":"bar","labels":["a","b"],"values":[20,-10]}\n```', 'FIG: {"table":[["x"],["2020"]]}', 'FIG: {"chart":"line","labels":["a"],"series":[{"name":"p","values":[1]},{"name":"q","values":[2]}]}']) {
    const r = F.split(t); assert.equal(r.specs.length, 1); assert.deepEqual(F.draw(r.specs[0]).errors, [], t);
  }
  assert.match(F.split('हल\nFIG: {"points":{"A":[0,0],\n📌 याद\nउत्तर: C').text, /उत्तर: C/);
});

test("ऊँचाई-दूरी: कोण और दूरी से app खुद चित्र निकालता है", () => {
  const F = globalThis.mmFig;
  const a = F.draw({ elevation: { points: [{ name: "C", angle: 45 }, { name: "D", angle: 30 }], gap: { a: "C", b: "D", len: 8.4 }, unit: "m" } });
  assert.deepEqual(a.errors, []); assert.match(a.svg, /11\.47 m/);
  const b = F.draw({ elevation: { points: [{ name: "M", angle: 53.13, dist: 72 }, { name: "N", angle: 36.87, dist: 128 }] } });
  assert.deepEqual(b.errors, []); assert.match(b.svg, /stroke="#04c"/);
});
