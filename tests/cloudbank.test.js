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
