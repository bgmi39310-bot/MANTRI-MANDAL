const test = require("node:test"), assert = require("node:assert/strict");
require("../bank.js"); const B = globalThis.mmBank;
test("bank: file padhna, galat row hatana, topic ke hisaab se chunna", () => {
  const b = B.parse(JSON.stringify({ bank: 1, exam: "RRB Group D", qs: [["Maths", "25 का 20% कितना है?", ["5", "4", "6", "7"], 0], ["Reasoning", "श्रृंखला: 2, 4, 6, 8, ?", ["10", "11", "12", "9"], 0], ["Maths", "adhoora", ["1"], 0]] }));
  assert.equal(b.qs.length, 2);
  assert.equal(B.choose(b.qs, "Maths", "Percentage", 5, new Set()).length, 1);
  assert.equal(B.choose(b.qs, "Reasoning", "Series", 5, new Set())[0].o[0], "10");
  assert.equal(B.choose(b.qs, "Maths", "Trigonometry", 5, new Set()).length, 0);
  assert.equal(B.parse("kharab"), null);
});
test("bank: series ka niyam code se", () => {
  const n = s => B.seriesNext("दी गई शृंखला में अगला पद? " + s);
  assert.equal(n("991 989 985 979 971 ?"), 961);
  assert.equal(n("3, 6, 12, 24, ?"), 48);
  assert.equal(n("616 610 612 606 608 ?"), null);          // do niyam wali: code andaaza nahi lagata
});
test("bank: chitra wala sawal, pehchan aur galat chitra", async () => {
  const img = "data:image/jpeg;base64,/9j/AAAA", img2 = "data:image/jpeg;base64,/9j/BBBB";
  const b = B.parse(JSON.stringify({ bank: 1, exam: "X", qs: [["Maths", "", ["A", "B", "C", "D"], 1, img], ["Maths", "", ["A", "B", "C", "D"], 2, img2], ["Maths", "q", ["A", "B", "C", "D"], 0, "https://x/y.png"]] }));
  assert.equal(b.qs.length, 2);
  const r = B.choose(b.qs, "Maths", "mixed", 5, new Set());
  assert.equal(r.length, 2);
  assert.notEqual(r[0].q, r[1].q);
  assert.equal(B.choose(b.qs, "Maths", "mixed", 5, new Set([r[0].id])).length, 1);
});
