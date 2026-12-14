import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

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

function parseAiJson(text: string | undefined): any {
  const raw = (text || "{}")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(raw);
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

    const contents: any[] = [];
    if (imageBase64) {
      const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
      const base64Data = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
      contents.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }
    contents.push({
      text: barcode
        ? `Визнач назву, вагу, калорії, білки, жири та вуглеводи для продукту за штрих-кодом або назвою: "${barcode}".`
        : description
          ? `Аналізуй їжу за цим описом: "${description}". Визнач харчову цінність.`
          : "Детально проаналізуй цю страву чи продукт на фото. Визнач назву, приблизну вагу порції в грамах, калорії, білки, жири, вуглеводи, інгредієнти та коротку пораду щодо харчування.",
    });

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: { parts: contents },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING, description: "Назва продукту або страви українською" },
            weightGrams: { type: Type.NUMBER, description: "Приблизна вага в грамах" },
            calories: { type: Type.NUMBER, description: "Калорії (ккал)" },
            protein: { type: Type.NUMBER, description: "Білки (г)" },
            fat: { type: Type.NUMBER, description: "Жири (г)" },
            carbs: { type: Type.NUMBER, description: "Вуглеводи (г)" },
            ingredients: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Список інгредієнтів або склад",
            },
            advice: { type: Type.STRING, description: "Коротка порада або коментар дієтолога українською" },
          },
          required: ["name", "weightGrams", "calories", "protein", "fat", "carbs"],
        },
        systemInstruction:
          "Ти професійний нутріціолог та дієтолог. Аналізуй їжу точно і повертай результат виключно у вказаному JSON форматі українською мовою.",
      },
    });

    res.json(parseAiJson(response.text));
  } catch (error: any) {
    console.error("Error analyzing food:", error);
    res.status(500).json({ error: error.message || "Помилка аналізу їжі через ШІ" });
  }
});

app.post("/api/meal-planner", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({ error: "API ключ Gemini не налаштовано на сервері" });
    }
    const { calorieTarget, dietType, goal, preferences } = req.body;

    const prompt = `Створи денний план харчування (сніданок, обід, вечеря, перекус) для цілі: "${goal || "схуднення"}", тип дієти: "${dietType || "збалансована"}", ціль калорій: ${calorieTarget || 2000} ккал. Додаткові побажання: "${preferences || "немає"}".`;

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            totalCalories: { type: Type.NUMBER },
            totalProtein: { type: Type.NUMBER },
            totalFat: { type: Type.NUMBER },
            totalCarbs: { type: Type.NUMBER },
            meals: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, description: "Сніданок / Обід / Вечеря / Перекус" },
                  title: { type: Type.STRING },
                  calories: { type: Type.NUMBER },
                  protein: { type: Type.NUMBER },
                  fat: { type: Type.NUMBER },
                  carbs: { type: Type.NUMBER },
                  recipe: { type: Type.STRING, description: "Короткий рецепт приготування" },
                },
                required: ["type", "title", "calories", "protein", "fat", "carbs", "recipe"],
              },
            },
          },
          required: ["totalCalories", "totalProtein", "totalFat", "totalCarbs", "meals"],
        },
        systemInstruction:
          "Ти професійний дієтолог. Складай збалансовані, смачні та реалістичні плани харчування українською мовою.",
      },
    });

    res.json(parseAiJson(response.text));
  } catch (error: any) {
    console.error("Error meal planner:", error);
    res.status(500).json({ error: error.message || "Помилка генерації плану харчування" });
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

    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        systemInstruction: `Ти персональний ШІ-дієтолог та тренер у додатку NutriAI. Користувач має контекст: ${JSON.stringify(userContext || {})}. Давай корисні, мотивуючі, науково обґрунтовані поради щодо харчування, БЖВ, схуднення та тренувань українською мовою.`,
      },
    });

    res.json({ reply: response.text });
  } catch (error: any) {
    console.error("Error coach chat:", error);
    res.status(500).json({ error: error.message || "Помилка чату з дієтологом" });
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

