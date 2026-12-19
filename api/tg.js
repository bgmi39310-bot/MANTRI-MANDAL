// Vercel serverless function: browser -> /api/tg -> Telegram Bot API.
// Sirf tab kaam aata hai jab browser seedha api.telegram.org na khol paye. Token har baar aapke phone se aata hai, yahan save nahi hota.
const METHODS = ["getMe", "getUpdates", "getFile"];
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST use karein" });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const token = String(body.token || "");
  if (!/^\d{5,12}:[\w-]{30,60}$/.test(token)) return res.status(400).json({ ok: false, error: "token galat hai" });
  try {
    if (body.file_path !== undefined) {                       // PDF utaro (response 4.5 MB se chhota hona chahiye, base64 ke baad)
      const p = String(body.file_path);
      if (!/^[\w\-\/.]{1,200}$/.test(p) || p.includes("..")) return res.status(400).json({ ok: false, error: "file path galat hai" });
      const r = await fetch("https://api.telegram.org/file/bot" + token + "/" + p);
      if (!r.ok) return res.status(r.status).json({ ok: false, error: "Telegram ne file nahi di (" + r.status + ")" });
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 3 * 1024 * 1024) return res.status(413).json({ ok: false, error: "PDF 3 MB se badi hai; is raaste se nahi aa sakti" });
      return res.status(200).json({ ok: true, b64: buf.toString("base64") });
    }
    const method = String(body.method || "");
    if (!METHODS.includes(method)) return res.status(400).json({ ok: false, error: "method allowed nahi" });
    const r = await fetch("https://api.telegram.org/bot" + token + "/" + method, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body.params && typeof body.params === "object" ? body.params : {}) });
    res.status(200).setHeader("Content-Type", "application/json").send(await r.text());
  } catch (e) {
    res.status(502).json({ ok: false, error: "Telegram tak pahunch nahi paye: " + e.message });
  }
};
