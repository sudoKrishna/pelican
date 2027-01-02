import type { ChatMessage } from "./deepseek.js";

export function geminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : null;
}

export function geminiModel(pro = false): string {
  if (pro) {
    return process.env.GEMINI_PRO_MODEL?.trim() || "gemini-2.5-flash";
  }
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash-lite";
}

function partsFromContent(content: ChatMessage["content"]): Array<Record<string, unknown>> {
  if (typeof content === "string") {
    return [{ text: content }];
  }
  const parts: Array<Record<string, unknown>> = [];
  for (const part of content) {
    if (part.type === "text") {
      parts.push({ text: part.text });
      continue;
    }
    const url = part.image_url.url;
    const match = url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i);
    if (match?.[1] && match[2]) {
      parts.push({
        inline_data: {
          mime_type: match[1].toLowerCase(),
          data: match[2],
        },
      });
    }
  }
  return parts;
}

export async function geminiJson(input: {
  messages: ChatMessage[];
  pro?: boolean;
  timeoutMs?: number;
}): Promise<unknown> {
  const apiKey = geminiApiKey();
  if (!apiKey) return null;
  const model = geminiModel(input.pro);
  const system = input.messages
    .filter((message) => message.role === "system")
    .map((message) => (typeof message.content === "string" ? message.content : ""))
    .filter(Boolean)
    .join("\n");
  const contents = input.messages
    .filter((message) => message.role !== "system")
    .map((message) => ({
      role: message.role === "assistant" ? "model" : "user",
      parts: partsFromContent(message.content),
    }));

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        signal: AbortSignal.timeout(input.timeoutMs ?? 25_000),
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: system ? { parts: [{ text: system }] } : undefined,
          contents,
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      },
    );
    if (!response.ok) {
      console.info(`[meal] gemini error status=${response.status} model=${model}`);
      return null;
    }
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    if (!text.trim()) return null;
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    return JSON.parse(text.slice(start, end + 1)) as unknown;
  } catch (error) {
    console.info(`[meal] gemini error model=${model} reason=${error instanceof Error ? error.name : "unknown"}`);
    return null;
  }
}
