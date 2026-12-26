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
