import { GoogleGenAI, Type } from '@google/genai';

const ALLOWED_LANGUAGES = new Set([
  'Chinese',
  'Korean',
  'Japanese',
  'Russian',
  'Turkish',
]);

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      topic?: unknown;
      language?: unknown;
      systemPrompt?: unknown;
    };

    const { topic, language, systemPrompt } = body;

    if (typeof topic !== 'string' || !topic.trim()) {
      return Response.json({ error: 'Topic is required.' }, { status: 400 });
    }

    if (typeof language !== 'string' || !ALLOWED_LANGUAGES.has(language)) {
      return Response.json({ error: 'Unsupported language.' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json(
        {
          error:
            'Missing GEMINI_API_KEY on server. Please configure it in Netlify Environment Variables.',
        },
        { status: 500 }
      );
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

    return Response.json({ dialogue, vocabulary });
  } catch (error: unknown) {
    console.error('Failed to generate dialogue:', error);
    const message =
      error instanceof Error
        ? error.message
        : 'Errore durante la generazione del dialogo.';
    return Response.json({ error: message }, { status: 500 });
  }
};
