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

      const config = {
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
      };

      const modelsToTry = [
        'gemini-4-hydrogen',
        'gemini-4-hydrogen',
        'gemini-3.1-flash-lite',
      ];

      let responseText = '';
      let lastError: unknown = null;

      for (let i = 0; i < modelsToTry.length; i++) {
        try {
          const response = await ai.models.generateContent({
            model: modelsToTry[i],
            contents: prompt,
            config,
          });
          responseText = response.text || '';
          lastError = null;
          break;
        } catch (err: unknown) {
          lastError = err;
          const status = getUpstreamStatus(err);
          const isTransient = status === 503 || status === 429 || status === 500;
          if (!isTransient || i === modelsToTry.length - 1) {
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 450 * (i + 1)));
        }
      }

      if (lastError) {
        throw lastError;
      }

      const rawData = JSON.parse(
        responseText || '{"dialogue":[], "vocabulary":[]}'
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
      const { status, message } = formatUpstreamError(error);
      return res.status(status).json({ error: message });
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

function getUpstreamStatus(error: unknown): number {
  if (typeof error === 'object' && error !== null) {
    const maybeStatus = (error as { status?: unknown }).status;
    if (typeof maybeStatus === 'number') return maybeStatus;
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string') {
      try {
        const parsed = JSON.parse(msg);
        if (typeof parsed?.error?.code === 'number') return parsed.error.code;
      } catch {
        // ignore JSON parse failure
      }
      if (msg.includes('503') || msg.includes('UNAVAILABLE')) return 503;
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) return 429;
    }
  }
  return 500;
}

function formatUpstreamError(error: unknown): {
  status: number;
  message: string;
} {
  const status = getUpstreamStatus(error);
  if (status === 503) {
    return {
      status: 503,
      message:
        'Il servizio AI è momentaneamente sovraccarico. Riprova tra qualche secondo.',
    };
  }
  if (status === 429) {
    return {
      status: 429,
      message:
        'Limite di richieste raggiunto. Attendi qualche istante o verifica la quota della tua API Key.',
    };
  }
  if (status === 400 || status === 401 || status === 403) {
    return {
      status,
      message:
        'API Key non valida o non autorizzata. Verifica GEMINI_API_KEY nelle impostazioni.',
    };
  }
  const rawMessage =
    error instanceof Error
      ? error.message
      : 'Errore durante la generazione del dialogo.';
  return { status: 500, message: rawMessage };
}
