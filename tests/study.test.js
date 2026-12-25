const test = require("node:test"), assert = require("node:assert/strict");
require("../study.js"); const S = globalThis.mmStudy;
test("study: dono hub ke index se chapter ke naam, code-fence saaf", () => {
  assert.equal(S.titles('{ num: "01", cat: "cell", en: "Nucleus", hi: "केंद्रक", file: "Nucleus.html" },')["Nucleus.html"], "केंद्रक (Nucleus)");
  assert.equal(S.titles('<a href="A.html" class="x"><div><h2>परमाणु संरचना</h2></div></a>')["A.html"], "परमाणु संरचना");
  const c = S.clean("```html\n<!DOCTYPE html><p>x</p>\n```");
  assert.ok(c.startsWith("<!DOCTYPE") && !c.includes("```"));
});
test("study: map/PDF ke naam, dohri copy chhodo, base jodo", () => {
  const f = S.files(["Bihar-River-Map-1536x1181.webp", "India-River-1324x1536.webp", "India-River-1324x1536 (1).webp", "readme.txt"], /\.webp$/);
  assert.deepEqual(f.map(x => x.n), ["Bihar River Map", "India River"]);
  assert.ok(S.clean("<html><head></head></html>", "https://x/").includes('<head><base href="https://x/">'));
});
test("study: topic se sahi map, galat map nahi", () => {
  const n = ["maps/Bihar-River-Map-1.webp", "maps/Bihar-Physical-Map.webp", "maps/India-River-1.webp", "maps/West_Bengal_River_Map.webp", "maps/Jammu-and-Kashmir-River-map.webp"];
  assert.deepEqual(S.matchMaps("बिहार की नदियाँ", n), [n[0]]);
  assert.deepEqual(S.matchMaps("भारत की नदियाँ व झीलें", n), [n[2]]);
  assert.deepEqual(S.matchMaps("west bengal river", n), [n[3]]);
  assert.deepEqual(S.matchMaps("कश्मीर", n), [n[4]]);
  assert.deepEqual(S.matchMaps("भारत की मिट्टियाँ", n), []);
  assert.equal(S.matchMaps("Bhugol (Bharat)", n), null);
  assert.equal(S.mapHindi(n[0]), "बिहार — नदी मानचित्र");
  assert.ok(S.wantsMap("GK/GS", "Bhugol (Bharat)") && !S.wantsMap("GK/GS", "Vishwa bhugol") && !S.wantsMap("Maths", "Percentage"));
});
