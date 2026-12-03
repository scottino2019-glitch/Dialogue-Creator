import { DialogueEntry, Language, VocabularyEntry } from "../types";

export interface GeneratedContent {
  dialogue: DialogueEntry[];
  vocabulary: VocabularyEntry[];
}

export interface AIConfig {
  systemPrompt?: string;
}

export async function generateDialogue(
  topic: string,
  language: Language,
  config?: AIConfig
): Promise<GeneratedContent> {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      topic,
      language,
      systemPrompt: config?.systemPrompt,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "Errore durante la generazione del dialogo."
    );
  }

  return {
    dialogue: Array.isArray(data.dialogue) ? data.dialogue : [],
    vocabulary: Array.isArray(data.vocabulary) ? data.vocabulary : [],
  };
}
