export type GrokMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";

function getGroqApiKey(): string {
  const apiKey = process.env.GROK_API_KEY?.trim();

  if (!apiKey) {
    throw new Error("GROK_API_KEY is missing.");
  }

  if (!apiKey.startsWith("gsk_")) {
    throw new Error("GROK_API_KEY must be a GroqCloud key that starts with gsk_.");
  }

  return apiKey;
}

export async function callGrok(system: string, user: string): Promise<string> {
  const response = await fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getGroqApiKey()}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        {
          role: "system",
          content: system,
        },
        {
          role: "user",
          content: user,
        },
      ],
      max_tokens: 1000,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Groq request failed: ${response.status} ${detail}`);
  }

  const payload = (await response.json()) as ChatCompletionResponse;

  return payload.choices?.[0]?.message?.content ?? "";
}

export { GROQ_CHAT_URL, GROQ_MODEL, getGroqApiKey };
