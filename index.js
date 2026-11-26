
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ai = new GoogleGenAI({
  apiKey: process.env.API_KEY
});

// Gunakan model yang sudah dipastikan tersedia
const GEMINI_MODEL = 'gemini-3.8-flash';

const sleep = (ms) =>
  new Promise(resolve => setTimeout(resolve, ms));

app.post('/api/chat', async (req, res) => {
  const { conversation } = req.body;

  if (!Array.isArray(conversation)) {
    return res.status(400).json({
      error: 'Format percakapan tidak valid.'
    });
  }

  const contents = conversation.map(({ role, text }) => ({
    role: role === 'model' ? 'model' : 'user',
    parts: [{ text: String(text || '') }]
  }));

  for (let attempt = 1; attempt <= 3; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      25000
    );

    try {
      const response = await ai.models.generateContent(
        {
          model: GEMINI_MODEL,
          contents,
          config: {
            temperature: 0.7,
            maxOutputTokens: 300,
            systemInstruction:
              'Jawab dengan sopan, singkat, jelas, dan tanpa simbol markdown.'
          }
        },
        { signal: controller.signal }
      );

      if (!response.text) {
        throw new Error('Respons AI kosong.');
      }

      return res.status(200).json({
        result: response.text
      });

    } catch (error) {
      console.error(`Gemini attempt ${attempt}:`, error);

      const message = String(
        error.message || error
      );

      const retryable =
        /503|429|500|high demand|overloaded|unavailable/i.test(message);

      if (retryable && attempt < 3) {
        await sleep(attempt * 2000);
        continue;
      }

      if (error.name === 'AbortError') {
        return res.status(504).json({
          error: 'AI membutuhkan waktu terlalu lama. Silakan coba lagi.'
        });
      }

      return res.status(
        retryable ? 503 : 500
      ).json({
        error: retryable
          ? 'Layanan AI sedang sibuk. Silakan coba beberapa saat lagi.'
          : 'Terjadi kesalahan pada layanan chatbot.'
      });

    } finally {
      clearTimeout(timeoutId);
    }
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Gemini Chatbot running on port ${PORT}`);
});
