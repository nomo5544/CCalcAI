import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "15mb" }));

// CORS support for /api/* routes
app.use("/api", (req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const PRIMARY_MODEL = "gemini-helium";

function parseAiJson(text: string | undefined): any {
  const raw = (text || "{}")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(raw);
}

function formatAiErrorMessage(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error || "");
  if (/503|UNAVAILABLE|high demand/i.test(raw)) {
    return "Сервіс ШІ тимчасово перевантажений. Спробуйте ще раз за кілька секунд.";
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return "Перевищено ліміт запитів до ШІ. Спробуйте трохи пізніше.";
  }
  if (/403|PERMISSION_DENIED|API_KEY_INVALID|401/i.test(raw)) {
    return "Немає доступу до сервісу ШІ. Перевірте налаштування ключа в Settings > Secrets.";
  }
  return fallback;
}

async function runInteractionWithRetry<T>(
  operation: () => Promise<T>,
  attempts = 2
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err || "");
      const retryable = /503|UNAVAILABLE|high demand|timeout|ECONNRESET/i.test(msg);
      if (!retryable || i === attempts - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
  }
  throw lastError;
}

// API Routes
app.post("/api/analyze-food", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "API ключ Gemini не налаштовано на сервері" });
    }
    const { imageBase64, description, barcode } = req.body;
    if (!imageBase64 && !description && !barcode) {
      return res.status(400).json({ error: "Потрібно надати фото, опис або штрих-код продукту" });
    }

    const inputBlocks: Array<
      | { type: "image"; mime_type: string; data: string }
      | { type: "text"; text: string }
    > = [];

    if (imageBase64 && typeof imageBase64 === "string") {
      const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
      const base64Data = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
      inputBlocks.push({
        type: "image",
        mime_type: mimeType,
        data: base64Data,
      });
    }

    inputBlocks.push({
      type: "text",
      text: barcode
        ? `Визнач назву, вагу, калорії, білки, жири та вуглеводи для продукту за штрих-кодом або назвою: "${barcode}".`
        : description
          ? `Аналізуй їжу за цим описом: "${description}". Визнач харчову цінність.`
          : "Детально проаналізуй цю страву чи продукт на фото. Визнач назву, приблизну вагу порції в грамах, калорії, білки, жири, вуглеводи, інгредієнти та коротку пораду щодо харчування.",
    });

    const interaction = await runInteractionWithRetry(() =>
      ai.interactions.create({
        model: PRIMARY_MODEL,
        input: inputBlocks,
        store: false,
        system_instruction:
          "Ти професійний нутріціолог та дієтолог. Аналізуй їжу точно і повертай результат виключно у вказаному JSON форматі українською мовою.",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              name: { type: "string", description: "Назва продукту або страви українською" },
              weightGrams: { type: "number", description: "Приблизна вага в грамах" },
              calories: { type: "number", description: "Калорії (ккал)" },
              protein: { type: "number", description: "Білки (г)" },
              fat: { type: "number", description: "Жири (г)" },
              carbs: { type: "number", description: "Вуглеводи (г)" },
              ingredients: {
                type: "array",
                items: { type: "string" },
                description: "Список інгредієнтів або склад",
              },
              advice: { type: "string", description: "Коротка порада або коментар дієтолога українською" },
            },
            required: ["name", "weightGrams", "calories", "protein", "fat", "carbs"],
          },
        },
      })
    );

    res.json(parseAiJson(interaction.output_text));
  } catch (error: any) {
    console.error("Error analyzing food:", error);
    res.status(502).json({
      error: formatAiErrorMessage(error, "Помилка аналізу їжі через ШІ"),
    });
  }
});

app.post("/api/meal-planner", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "API ключ Gemini не налаштовано на сервері" });
    }
    const { calorieTarget, dietType, goal, preferences } = req.body;

    const prompt = `Створи денний план харчування (сніданок, обід, вечеря, перекус) для цілі: "${goal || "схуднення"}", тип дієти: "${dietType || "збалансована"}", ціль калорій: ${calorieTarget || 2000} ккал. Додаткові побажання: "${preferences || "немає"}".`;

    const interaction = await runInteractionWithRetry(() =>
      ai.interactions.create({
        model: PRIMARY_MODEL,
        input: prompt,
        store: false,
        system_instruction:
          "Ти професійний дієтолог. Складай збалансовані, смачні та реалістичні плани харчування українською мовою.",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              totalCalories: { type: "number" },
              totalProtein: { type: "number" },
              totalFat: { type: "number" },
              totalCarbs: { type: "number" },
              meals: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    type: { type: "string", description: "Сніданок / Обід / Вечеря / Перекус" },
                    title: { type: "string" },
                    calories: { type: "number" },
                    protein: { type: "number" },
                    fat: { type: "number" },
                    carbs: { type: "number" },
                    recipe: { type: "string", description: "Короткий рецепт приготування" },
                  },
                  required: ["type", "title", "calories", "protein", "fat", "carbs", "recipe"],
                },
              },
            },
            required: ["totalCalories", "totalProtein", "totalFat", "totalCarbs", "meals"],
          },
        },
      })
    );

    res.json(parseAiJson(interaction.output_text));
  } catch (error: any) {
    console.error("Error meal planner:", error);
    res.status(502).json({
      error: formatAiErrorMessage(error, "Помилка генерації плану харчування"),
    });
  }
});

app.post("/api/coach-chat", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "API ключ Gemini не налаштовано на сервері" });
    }
    const { messages, userContext } = req.body;
    const historyList = Array.isArray(messages) ? messages : [];
    const lastMessage = historyList[historyList.length - 1]?.content || "Привіт";

    const historyContext = historyList
      .slice(0, -1)
      .slice(-8)
      .map((m: any) => `${m.role === "user" ? "Користувач" : "Дієтолог"}: ${m.content}`)
      .join("\n");

    const prompt = historyContext
      ? `Історія діалогу:\n${historyContext}\n\nНове запитання користувача: ${lastMessage}`
      : lastMessage;

    const interaction = await runInteractionWithRetry(() =>
      ai.interactions.create({
        model: PRIMARY_MODEL,
        input: prompt,
        store: false,
        system_instruction: `Ти персональний ШІ-дієтолог та тренер у додатку NutriAI. Користувач має контекст: ${JSON.stringify(userContext || {})}. Давай корисні, мотивуючі, науково обґрунтовані поради щодо харчування, БЖВ, схуднення та тренувань українською мовою.`,
      })
    );

    res.json({ reply: interaction.output_text || "" });
  } catch (error: any) {
    console.error("Error coach chat:", error);
    res.status(502).json({
      error: formatAiErrorMessage(error, "Помилка чату з дієтологом"),
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  const distDir = path.join(__dirname, "dist");

  if (isProd && fs.existsSync(distDir)) {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith("index.html") || filePath.endsWith("sw.js")) {
            res.setHeader("Cache-Control", "no-cache");
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      })
    );
    app.get("*", (_req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
