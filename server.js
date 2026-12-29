
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.AI_API_KEY;
const API_URL = process.env.AI_API_URL;
const MODEL = process.env.AI_MODEL;

const server = http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "GET" && req.url === "/") {
    try {
      const html = fs.readFileSync(
        path.join(__dirname, "index.html")
      );
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8"
      });
      return res.end(html);
    } catch {
      res.writeHead(500);
      return res.end("GMAXI interface not found");
    }
  }

  if (req.method !== "POST" || req.url !== "/api/chat") {
    res.writeHead(404);
    return res.end("Not found");
  }

  let body = "";

  req.on("data", chunk => {
    body += chunk.toString();
    if (body.length > 30000) {
      req.destroy();
    }
  });

  req.on("end", async () => {
    try {
      if (!API_KEY || !API_URL || !MODEL) {
        throw new Error("AI engine is not configured");
      }

      const data = JSON.parse(body);

      if (
        typeof data.message !== "string" ||
        !data.message.trim()
      ) {
        throw new Error("Please enter a valid message");
      }

      const history = Array.isArray(data.history)
        ? data.history.slice(-12).filter(item =>
            ["user", "assistant"].includes(item.role) &&
            typeof item.content === "string"
          )
        : [];

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${API_KEY}`
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            {
              role: "system",
              content:
                "You are GMAXI AI, an intelligent and helpful assistant. Answer accurately, naturally and clearly. Respond in the user's language."
            },
            ...history,
            {
              role: "user",
              content: data.message.trim()
            }
          ],
          temperature: 0.7
        }),
        signal: AbortSignal.timeout(45000)
      });

      if (!response.ok) {
        throw new Error("AI provider request failed");
      }

      const result = await response.json();
      const reply = result.choices?.[0]?.message?.content;

      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("Invalid AI response");
      }

      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });

      res.end(JSON.stringify({ reply }));

    } catch (error) {
      res.writeHead(500, {
        "Content-Type": "application/json; charset=utf-8"
      });

      res.end(JSON.stringify({
        error: "تعذر إتمام الطلب. تحقق من إعداد محرك الذكاء الاصطناعي."
      }));
    }
  });
});

server.listen(PORT, () => {
  console.log(`GMAXI AI running on port ${PORT}`);
});
