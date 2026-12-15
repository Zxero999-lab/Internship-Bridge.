// Anthropic API key нь зөвхөн Netlify-ийн ANTHROPIC_API_KEY хувьсагчид байна, хуудсанд бичихгүй.
const hits = new Map();
export default async (req) => {
  const j = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
  if (req.method !== "POST") return j({ error: "method" }, 405);
  const ip = req.headers.get("x-nf-client-connection-ip") || "x";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= 30) return j({ error: "rate" }, 429); // нэг IP цагт 30 хүсэлт
  recent.push(now); hits.set(ip, recent);
  let prompt;
  try { ({ prompt } = await req.json()); } catch { return j({ error: "bad" }, 400); }
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 8000) return j({ error: "bad" }, 400);
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: "claude-sonnet-5-5", max_tokens: 1200, messages: [{ role: "user", content: prompt }] }),
  });
  if (!r.ok) return j({ error: "upstream" }, 502);
  const d = await r.json();
  return j({ text: (d.content || []).map((c) => c.text || "").join("") });
};
export const config = { path: "/api/ai" };
