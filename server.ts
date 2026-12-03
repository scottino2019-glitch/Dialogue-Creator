import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_LANGUAGES = new Set([
  'Chinese',
  'Korean',
  'Japanese',
  'Russian',
  'Turkish',
]);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.post('/api/generate', async (req, res) => {
    try {
      const { topic, language, systemPrompt } = req.body ?? {};

      if (typeof topic !== 'string' || !topic.trim()) {
        return res.status(400).json({ error: 'Topic is required.' });
      }

      if (typeof language !== 'string' || !ALLOWED_LANGUAGES.has(language)) {
        return res.status(400).json({ error: 'Unsupported language.' });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error:
            'Missing GEMINI_API_KEY on server. Please configure it in Settings > Secrets.',
        });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstructions =
        typeof systemPrompt === 'string' && systemPrompt.trim()
          ? systemPrompt.trim()
          : 'Generate a professional and helpful dialogue.';

      const prompt = `Generate a dialogue in ${language} about "${topic.trim()}".
Provide the result as a JSON object with two fields:
1. "dialogue": An array of dialogue lines.
   Each object should have:
   - speaker: string (name of the character)
   - text: string (the text in ${language})
   - translation: string (the text in Italian)
   - pronunciation: string (phonetic pronunciation, e.g. Pinyin for Chinese, Romaji for Japanese, etc.)
   - side: "left" or "right" (to differentiate speakers)
2. "vocabulary": An array of 5-8 key words or short phrases extracted from the dialogue.
   Each object should have:
   - word: string (the word in ${language})
   - translation: string (the word in Italian)
   - pronunciation: string (phonetic pronunciation)

Output exactly 4-6 lines of dialogue and a comprehensive vocabulary list.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: systemInstructions,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dialogue: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    speaker: { type: Type.STRING },
                    text: { type: Type.STRING },
                    translation: { type: Type.STRING },
                    pronunciation: { type: Type.STRING },
                    side: { type: Type.STRING, enum: ['left', 'right'] },
                  },
                  required: [
                    'speaker',
                    'text',
                    'translation',
                    'pronunciation',
                    'side',
                  ],
                },
              },
              vocabulary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    translation: { type: Type.STRING },
                    pronunciation: { type: Type.STRING },
                  },
                  required: ['word', 'translation', 'pronunciation'],
                },
              },
            },
            required: ['dialogue', 'vocabulary'],
          },
        },
      });

      const rawData = JSON.parse(
        response.text || '{"dialogue":[], "vocabulary":[]}'
      );

      const dialogue = (rawData.dialogue || []).map(
        (item: Record<string, unknown>) => ({
          ...item,
          id: Math.random().toString(36).substring(2, 11),
        })
      );

      const vocabulary = (rawData.vocabulary || []).map(
        (item: Record<string, unknown>) => ({
          ...item,
          id: Math.random().toString(36).substring(2, 11),
        })
      );

      return res.json({ dialogue, vocabulary });
    } catch (error: unknown) {
      console.error('Failed to generate dialogue:', error);
      const message =
        error instanceof Error
          ? error.message
          : 'Errore durante la generazione del dialogo.';
      return res.status(500).json({ error: message });
    }
  });

  let viteServer: { close: () => Promise<void> } | null = null;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    viteServer = vite;
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const maxRetries = 5;
  let attempts = 0;

  const listenWithRetry = () => {
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://0.0.0.0:${PORT}`);
    });

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' && attempts < maxRetries) {
        attempts += 1;
        console.warn(`Port ${PORT} in use, retrying (${attempts}/${maxRetries})...`);
        setTimeout(listenWithRetry, 400);
        return;
      }
      console.error('Server listen error:', err);
      process.exit(1);
    });

    const shutdown = async () => {
      server.close(async () => {
        if (viteServer) {
          await viteServer.close().catch(() => {});
        }
        process.exit(0);
      });
      setTimeout(() => process.exit(0), 1500).unref();
    };

    process.once('SIGTERM', shutdown);
    process.once('SIGINT', shutdown);
  };

  listenWithRetry();
}

startServer();
