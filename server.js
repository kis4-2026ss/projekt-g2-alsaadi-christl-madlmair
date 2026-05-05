const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "public");

const AI_PROVIDER = (process.env.AI_PROVIDER || "ollama").toLowerCase();
const OLLAMA_URL = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen2.5:7b";
const OPENAI_MODEL = process.env.OPENAI_MODEL || "gpt-5-nano";

const questSchemaExample = {
  title: "Kurzer Questtitel",
  scene: "2-4 Saetze atmosphaerischer Text am aktuellen Ort.",
  objective: "Konkretes Ziel der Begegnung.",
  difficulty: "easy | normal | risky",
  choices: [
    {
      label: "Kurze Aktion",
      result: "Text, der nach der Auswahl angezeigt wird.",
      effects: { hp: 0, energy: -1, gold: 1, reputation: 0 },
    },
  ],
};

const systemPrompt = `
Du bist der KI-Spielleiter fuer ein kleines deutschsprachiges Textadventure im Stil klassischer Parser-Adventures.
Erzeuge genau eine neue Quest/Begegnung basierend auf Spielzustand, aktuellem Ort, Inventar und Verlauf.
Antworte ausschliesslich mit gueltigem JSON, ohne Markdown und ohne Erklaertext.

Regeln:
- Sprache: Deutsch.
- Nutze den aktuellen Ort aus dem Spielzustand.
- Erfinde keine neue Karte, keine neuen Ausgaenge und keine neuen permanenten Raeume.
- Du darfst kleine Ereignisse, Figuren, Hinweise, Hindernisse oder Fundstuecke fuer die Begegnung beschreiben.
- Die Quest muss spielbar, kurz und eindeutig sein.
- Erzeuge 2 bis 3 choices.
- Jeder choice braucht label, result und effects.
- effects darf nur diese Integer-Felder enthalten: hp, energy, gold, reputation.
- Werte der effects muessen zwischen -3 und 3 liegen.
- Schwierigkeit ist easy, normal oder risky.
- Keine Marken, keine urheberrechtlich geschuetzten Figuren.
- Schreibe labels als kurze Spieleraktionen, passend zu Parser-Adventures.

JSON-Form:
${JSON.stringify(questSchemaExample)}
`.trim();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        req.destroy();
        reject(new Error("Request body too large"));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) {
      throw new Error("AI response did not contain JSON.");
    }
    return JSON.parse(match[0]);
  }
}

function validateQuest(quest) {
  if (!quest || typeof quest !== "object") {
    throw new Error("Quest is not an object.");
  }

  const requiredTextFields = ["title", "scene", "objective", "difficulty"];
  for (const field of requiredTextFields) {
    if (typeof quest[field] !== "string" || quest[field].trim().length === 0) {
      throw new Error(`Quest field '${field}' is missing.`);
    }
  }

  if (!["easy", "normal", "risky"].includes(quest.difficulty)) {
    quest.difficulty = "normal";
  }

  if (!Array.isArray(quest.choices) || quest.choices.length < 2 || quest.choices.length > 3) {
    throw new Error("Quest must contain 2 to 3 choices.");
  }

  quest.choices = quest.choices.map((choice, index) => {
    if (!choice || typeof choice !== "object") {
      throw new Error(`Choice ${index + 1} is invalid.`);
    }

    const effects = choice.effects && typeof choice.effects === "object" ? choice.effects : {};
    return {
      label: String(choice.label || `Aktion ${index + 1}`).slice(0, 80),
      result: String(choice.result || "Die Aktion veraendert die Lage.").slice(0, 500),
      effects: {
        hp: clampEffect(effects.hp),
        energy: clampEffect(effects.energy),
        gold: clampEffect(effects.gold),
        reputation: clampEffect(effects.reputation),
      },
    };
  });

  return quest;
}

function clampEffect(value) {
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return 0;
  }
  return Math.max(-3, Math.min(3, parsed));
}

function buildUserPrompt(gameState) {
  return JSON.stringify(
    {
      gameState,
      instruction:
        "Erzeuge die naechste KI-Begegnung fuer den aktuellen Ort. Sie soll zum Inventar, Status und bisherigen Verlauf passen.",
    },
    null,
    2,
  );
}

async function generateQuest(gameState) {
  if (AI_PROVIDER === "openai") {
    return generateQuestWithOpenAI(gameState);
  }
  if (AI_PROVIDER === "ollama") {
    return generateQuestWithOllama(gameState);
  }
  throw new Error(`Unknown AI_PROVIDER '${AI_PROVIDER}'. Use 'ollama' or 'openai'.`);
}

async function checkProviderHealth() {
  if (AI_PROVIDER === "openai") {
    return {
      ok: Boolean(process.env.OPENAI_API_KEY),
      provider: AI_PROVIDER,
      model: OPENAI_MODEL,
      detail: process.env.OPENAI_API_KEY ? "OpenAI API key is configured." : "OPENAI_API_KEY is not set.",
    };
  }

  if (AI_PROVIDER !== "ollama") {
    return {
      ok: false,
      provider: AI_PROVIDER,
      model: "",
      detail: `Unknown AI_PROVIDER '${AI_PROVIDER}'.`,
    };
  }

  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!response.ok) {
      return {
        ok: false,
        provider: AI_PROVIDER,
        model: OLLAMA_MODEL,
        detail: `Ollama answered with status ${response.status}.`,
      };
    }

    const data = await response.json();
    const models = Array.isArray(data.models) ? data.models : [];
    const hasModel = models.some((model) => model.name === OLLAMA_MODEL);

    return {
      ok: hasModel,
      provider: AI_PROVIDER,
      model: OLLAMA_MODEL,
      detail: hasModel ? "Ollama model is available." : `Ollama is running, but '${OLLAMA_MODEL}' is not installed.`,
    };
  } catch (error) {
    return {
      ok: false,
      provider: AI_PROVIDER,
      model: OLLAMA_MODEL,
      detail: error.message,
    };
  }
}

async function generateQuestWithOllama(gameState) {
  const response = await fetch(`${OLLAMA_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      format: "json",
      stream: false,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildUserPrompt(gameState) },
      ],
      options: {
        temperature: 0.85,
        top_p: 0.9,
        num_predict: 650,
      },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Ollama request failed (${response.status}): ${detail}`);
  }

  const data = await response.json();
  const content = data.message && data.message.content;
  if (!content) {
    throw new Error("Ollama returned no message content.");
  }

  return validateQuest(safeJsonParse(content));
}

async function generateQuestWithOpenAI(gameState) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not set.");
  }

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      input: [
        { role: "system", content: systemPrompt },
        { role: "user", content: buildUserPrompt(gameState) },
      ],
      temperature: 0.85,
      max_output_tokens: 650,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`OpenAI request failed (${response.status}): ${detail}`);
  }

  const data = await response.json();
  const content = extractOpenAIText(data);
  if (!content) {
    throw new Error("OpenAI returned no text content.");
  }

  return validateQuest(safeJsonParse(content));
}

function extractOpenAIText(data) {
  if (typeof data.output_text === "string") {
    return data.output_text;
  }

  const output = Array.isArray(data.output) ? data.output : [];
  for (const item of output) {
    const content = Array.isArray(item.content) ? item.content : [];
    for (const part of content) {
      if (typeof part.text === "string") {
        return part.text;
      }
    }
  }

  return "";
}

function serveStatic(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const requestedPath = url.pathname === "/" ? "/index.html" : url.pathname;
  const filePath = path.normalize(path.join(PUBLIC_DIR, requestedPath));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const extension = path.extname(filePath);
    res.writeHead(200, {
      "Content-Type": mimeTypes[extension] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/health") {
      sendJson(res, 200, await checkProviderHealth());
      return;
    }

    if (req.method === "POST" && req.url === "/api/quest") {
      const rawBody = await readBody(req);
      const body = rawBody ? JSON.parse(rawBody) : {};
      const quest = await generateQuest(body.gameState || {});
      sendJson(res, 200, { quest });
      return;
    }

    if (req.method === "GET") {
      serveStatic(req, res);
      return;
    }

    sendJson(res, 405, { error: "Method not allowed" });
  } catch (error) {
    sendJson(res, 502, {
      error: "AI quest generation failed",
      detail: error.message,
      provider: AI_PROVIDER,
      hint:
        AI_PROVIDER === "ollama"
          ? "Installiere Ollama, starte den Dienst und lade ein Modell, z.B. qwen2.5:7b."
          : "Pruefe OPENAI_API_KEY und OPENAI_MODEL.",
    });
  }
});

server.listen(PORT, () => {
  console.log(`AI Quest Minigame laeuft auf http://localhost:${PORT}`);
  console.log(`AI provider: ${AI_PROVIDER}`);
});
