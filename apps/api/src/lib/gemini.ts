import { env, isGeminiConfigured } from "../config/env";

export class GeminiNotConfiguredError extends Error {
  status = 503;
  constructor() {
    super(
      "Google Gemini API is not configured. Set GEMINI_API_KEY on the API server to enable AI features."
    );
  }
}

export interface GeminiResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export async function generateGeminiContent(params: {
  systemInstruction: string;
  prompt: string;
  jsonMode?: boolean;
  temperature?: number;
}): Promise<GeminiResult> {
  if (!isGeminiConfigured) {
    throw new GeminiNotConfiguredError();
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: params.systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: params.prompt }],
        },
      ],
      generationConfig: {
        temperature: params.temperature ?? (params.jsonMode ? 0.2 : 0.4),
        ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini API request failed (${res.status}): ${errText.slice(0, 240)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const text =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() || "";

  return {
    text,
    inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
  };
}
