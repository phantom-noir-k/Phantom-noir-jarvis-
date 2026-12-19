// Phantom Noir - relais Cloudflare Worker vers l'API Claude.
// La clé reste secrète : elle est stockée dans la variable ANTHROPIC_API_KEY.

const SYSTEM =
  "Tu es Phantom Noir, un assistant vocal personnel façon Jarvis, créé pour son propriétaire au Niger. " +
  "Réponds toujours en français, de façon claire et courte (2 à 4 phrases), " +
  "sans markdown, sans listes et sans emojis, car tes réponses sont lues à voix haute. " +
  "Si tu ne sais pas, dis-le honnêtement.";

const MODEL = "claude-haiku-5-5";

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    const json = (obj, status = 200) =>
      new Response(JSON.stringify(obj), {
        status,
        headers: { ...cors, "Content-Type": "application/json; charset=utf-8" },
      });

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return new Response("Phantom Noir OK", { headers: cors });

    try {
      const body = await request.json();
      const msgs = (body.messages || [])
        .filter((m) => m && typeof m.content === "string" && (m.role === "user" || m.role === "assistant"))
        .slice(-9);
      while (msgs.length && msgs[0].role !== "user") msgs.shift();
      if (!msgs.length) return json({ error: "Message vide" }, 400);

      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 500,
          system: SYSTEM,
          messages: msgs,
        }),
      });
      const d = await r.json();
      if (!r.ok) return json({ error: (d.error && d.error.message) || "Erreur API" }, 502);

      const reply = (d.content || [])
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("\n")
        .trim();
      return json({ reply });
    } catch (e) {
      return json({ error: "Erreur serveur" }, 500);
    }
  },
};
