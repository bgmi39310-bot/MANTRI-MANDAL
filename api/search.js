// Vercel serverless function: browser -> /api/search -> Tavily
// Key do tareeke se aa sakti hai: (1) site ki Settings se (body.key), ya (2) Vercel env var TAVILY_API_KEY
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST use karein" });
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};
  const query = String(body.query || "").trim().slice(0, 400);
  const key = String(body.key || process.env.TAVILY_API_KEY || "").trim();
  if (!query) return res.status(400).json({ error: "query khaali hai" });
  if (!key) return res.status(400).json({ error: "Tavily key nahi mili" });
  try {
    const r = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
      body: JSON.stringify({
        query,
        max_results: Math.min(Number(body.max_results) || 5, 8),
        search_depth: body.depth === "advanced" ? "advanced" : "basic",
        include_answer: true,
        include_images: !!body.images,
        ...(Array.isArray(body.exclude_domains) ? { exclude_domains: body.exclude_domains.slice(0, 20).map(String) } : {}),
        ...(Array.isArray(body.include_domains) ? { include_domains: body.include_domains.slice(0, 5).map(String) } : {}),
        ...(["general", "news"].includes(body.topic) ? { topic: body.topic } : {}),
        ...(["day", "week", "month", "year"].includes(body.time_range) ? { time_range: body.time_range } : {})
      })
    });
    const text = await r.text();
    res.status(r.status).setHeader("Content-Type", "application/json").send(text);
  } catch (e) {
    res.status(502).json({ error: "Tavily tak pahunch nahi paye: " + e.message });
  }
};
