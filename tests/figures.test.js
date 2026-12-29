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
  const a = F.draw({ elevation: { points: [{ name: "C", angle: 45, side: "left" }, { name: "D", angle: 30, side: "left" }], gap: { a: "C", b: "D", len: 8.4 }, unit: "m" } });
  assert.deepEqual(a.errors, []); assert.match(a.svg, /11\.47 m/);
  const b = F.draw({ elevation: { points: [{ name: "M", angle: 53.13, dist: 72, side: "left" }, { name: "N", angle: 36.87, dist: 128, side: "left" }] } });
  assert.deepEqual(b.errors, []); assert.match(b.svg, /stroke="#04c"/);
});

test("ऊँचाई-दूरी: विपरीत ओर के जहाज़ और दो मीनारें", () => {
  const F = globalThis.mmFig, ships = side => ({ elevation: { points: [{ name: "C", angle: 60, ...side[0] }, { name: "D", angle: 30, ...side[1] }], gap: { a: "C", b: "D", len: "230*√3" }, h: 172.5 } });
  for (const s of [[{ side: "left" }, { side: "right" }], [{}, {}], [{ side: "left" }, { side: "left" }]]) {   // दिशा छूटे या गलत हो तो भी हल की ऊँचाई से सही
    const r = F.draw(ships(s)); assert.deepEqual(r.errors, []); assert.match(r.svg, /h = 172\.5/); assert.match(r.svg, />298\.78</);
  }
  assert.ok(F.draw({ elevation: { points: [{ name: "C", angle: 60 }, { name: "D", angle: 30 }], gap: { a: "C", b: "D", len: 100 } } }).errors.length);
  const t = F.draw({ elevation: { point: "M", midpoint: true, towers: [{ name: "P", angle: 45, side: "left" }, { name: "Q", angle: 60, side: "right" }] } });
  assert.deepEqual(t.errors, []); assert.match(t.svg, />√3x</);
});
test("ऊँचाई से देखना: कार और उसके ठीक ऊपर गुब्बारा", () => {
  const ok = F.draw({ elevation: { view: { height: 50, down: 30, up: 60 }, h: 200, unit: "m" } });
  assert.deepStrictEqual(ok.errors, []);
  for (const t of ["50 m", "86.6 m", "150 m", "200 m", "30°", "60°"]) assert.ok(ok.svg.includes(t), t);
  assert.ok(F.draw({ elevation: { view: { height: 50, down: 30, up: 60 }, h: 150 } }).errors.length);
  assert.deepStrictEqual(F.draw({ elevation: { view: { dist: 30, down: 45, down2: 30 } } }).errors, []);
});
