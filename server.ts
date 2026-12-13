import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({ limit: "15mb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// API Routes
app.post("/api/analyze-food", async (req, res) => {
  try {
    const { imageBase64, description, barcode } = req.body;
    if (!imageBase64 && !description && !barcode) {
      return res.status(400).json({ error: "Потрібно надати фото, опис або штрих-код продукту" });
    }

    const contents: any[] = [];
    if (imageBase64) {
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      contents.push({
        inlineData: {
          mimeType: "image/jpeg",
          data: base64Data,
        },
      });
    }
    contents.push({
      text: barcode 
        ? `Визнач назву, вагу, калорії, білки, жири та вуглеводи для продукту за штрих-кодом: "${barcode}".`
        : description 
          ? `Аналізуй їжу за цим описом: "${description}". Визнач харчову цінність.`
          : "Детально проаналізуй цю страву чи продукт на фото. Визнач назву, вагу в грамах, калорії, білки, жири, вуглеводи, інгредієнти та коротку пораду щодо харчування.",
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
              description: "Список інгредієнтів або склад" 
            },
            advice: { type: Type.STRING, description: "Коротка порада або коментар дієтолога українською" }
          },
          required: ["name", "weightGrams", "calories", "protein", "fat", "carbs"]
        },
        systemInstruction: "Ти професійний нутріціолог та дієтолог. Аналізуй їжу точно і повертай результат виключно у вказаному JSON форматі українською мовою."
      }
    });

    let resultText = response.text || "{}";
    resultText = resultText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "").trim();
    const data = JSON.parse(resultText);
    res.json(data);
  } catch (error: any) {
    console.error("Error analyzing food:", error);
    res.status(500).json({ error: error.message || "Помилка аналізу їжі через ШІ" });
  }
});

app.post("/api/meal-planner", async (req, res) => {
  try {
    const { calorieTarget, dietType, goal, preferences } = req.body;
    
    const prompt = `Створи денний план харчування (сніданок, обід, вечеря, перекус) для цілі: "${goal || 'схуднення'}", тип дієти: "${dietType || 'збалансована'}", ціль калорій: ${calorieTarget || 2000} ккал. Додаткові побажання: "${preferences || 'немає'}".`;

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
                  recipe: { type: Type.STRING, description: "Короткий рецепт приготування" }
                },
                required: ["type", "title", "calories", "protein", "fat", "carbs", "recipe"]
              }
            }
          },
          required: ["totalCalories", "totalProtein", "totalFat", "totalCarbs", "meals"]
        },
        systemInstruction: "Ти професійний дієтолог. Складай збалансовані, смачні та реалістичні плани харчування українською мовою."
      }
    });

    let planText = response.text || "{}";
    planText = planText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "").trim();
    const data = JSON.parse(planText);
    res.json(data);
  } catch (error: any) {
    console.error("Error meal planner:", error);
    res.status(500).json({ error: error.message || "Помилка генерації плану харчування" });
  }
});

app.post("/api/coach-chat", async (req, res) => {
  try {
    const { messages, userContext } = req.body;
    // messages: array of { role: 'user' | 'model', content: string }

    const formattedHistory = (messages || []).slice(0, -1).map((m: any) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    }));

    const lastMessage = messages?.[messages.length - 1]?.content || "Привіт";

    const chat = ai.chats.create({
      model: "gemini-4-hydrogen",
      config: {
        systemInstruction: `Ти персональний ШІ-дієтолог та тренер у додатку NutriAI. Користувач має контекст: ${JSON.stringify(userContext || {})}. Давай корисні, мотивуючі, науково обґрунтовані поради щодо харчування, БЖВ, схуднення та тренувань українською мовою.`,
      }
    });

    // Send previous history if any
    for (const hist of formattedHistory) {
      // In @google/genai, we can add history or just use chat
    }

    const response = await chat.sendMessage({ message: lastMessage });
    res.json({ reply: response.text });
  } catch (error: any) {
    console.error("Error coach chat:", error);
    res.status(500).json({ error: error.message || "Помилка чату з дієтологом" });
  }
});

// Setup Vite middleware for development
async function startServer() {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });

  app.use(vite.middlewares);

  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

startServer();
