const test = require("node:test"), assert = require("node:assert");
require("../bank.js");
const B = globalThis.mmBank, img = "data:image/jpeg;base64," + "A".repeat(5000);

test("image explain poora rehta hai", () => {
  const b = B.parse(JSON.stringify({ bank: 1, exam: "Sir - Clock", qs: [["Reasoning", "घड़ी (Clock) · सवाल 1", ["a", "b", "c", "d"], 1, img, "घड़ी (Clock)", img]] }));
  assert.equal(b.qs[0][6], img);
});

test("GitHub se bank: kharab file chhoot jaati hai", async () => {
  const bad = Buffer.from('{"x":1}').toString("base64");
  const api = async u => u.includes("/trees/") ? { tree: [{ type: "blob", path: "a.json", sha: "1" }, { type: "blob", path: "README.md", sha: "2" }] } : { content: bad };
  assert.deepEqual(await B.fromGithub(api, "u/r"), { added: [], same: 0, bad: ["a.json"] });
});

test("current affairs sawal pehchaan: exam tag ka saal nahi ginta", () => {
  const q = t => ["GK/GS", t, ["a", "b", "c", "d"], 0];
  assert.ok(B.isCurrent(q("2025 में पद्मश्री किसे मिला?\n(RRB NTPC 2025 Shift 1)")));
  assert.ok(B.isCurrent(q("भारत के वर्तमान मुख्य न्यायाधीश कौन हैं?")));
  assert.ok(!B.isCurrent(q("लोथल किस राज्य में है?\n(RPF SI(06/01/2019) Shift 1)")));
  assert.ok(!B.isCurrent(q("प्लासी का युद्ध कब हुआ?\n(RRB JE (26/05/2019) Shift 2 CBT 1)")));
  assert.ok(!B.isCurrent(["Maths", "2025 का 10% क्या है?", ["a", "b", "c", "d"], 0]));
});

test("ranking: ek hi tareeke ke 2 sawal, alag tareeka bacha rehta hai", () => {
  require("../practice.js");
  const q = t => ["Reasoning", t, ["1", "2", "3", "4"], 0];
  const same = [12, 15, 18, 21, 30].map(n => q(`एक पंक्ति में राम बाएँ से ${n}वें और दाएँ से ${n + 3}वें स्थान पर है। पंक्ति में कुल कितने व्यक्ति हैं?`));
  const other = q("पाँच मित्रों में A, B से लंबा है लेकिन C से छोटा है। सबसे लंबा कौन है?");
  assert.equal(globalThis.mmPractice.thin(same.concat([other])).length, 3);
  assert.ok(B.isCurrent(q("2025 में जारी भ्रष्टाचार सूचकांक में भारत की रैंकिंग क्या है?")));
  assert.ok(!B.isCurrent(q("15 अगस्त 2020 को कौन-सा दिन था?")));
});

test("trim: sirf badle hue bank, aur sha bana rehta hai", () => {
  const a = ["GK/GS", "a"], b = ["GK/GS", "b"], c = ["GK/GS", "c"];
  const out = B.trim([{ exam: "x", sha: "1", qs: [a, b] }, { exam: "y", qs: [c] }], new Set([a, c]));
  assert.deepEqual(out, [{ exam: "x", sha: "1", qs: [a] }]);
});
