const DEEPSEEK_BASE_URL = "https://api.deepseek.com";
const DEFAULT_MODEL = "deepseek-flash";

export type ChatContent =
  | string
  | Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string; detail?: "low" | "high" | "original" | "auto" } }
    >;

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: ChatContent;
};

export function deepseekApiKey(): string | null {
  const key = process.env.DEEPSEEK_API_KEY?.trim();
  return key ? key : null;
}

export function deepseekModel(priority = false): string {
  if (priority) {
    const premium = process.env.DEEPSEEK_PRO_MODEL?.trim();
    if (premium) {
      return premium;
    }
  }
  const model = process.env.DEEPSEEK_MODEL?.trim();
  return model || DEFAULT_MODEL;
}

export function toImageDataUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  const dataUrl = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/i);
  if (dataUrl?.[1] && dataUrl[2]) {
    const compact = normalizeBase64(dataUrl[2]);
    return compact ? `data:${dataUrl[1].toLowerCase()};base64,${compact}` : null;
  }
  if (trimmed.startsWith("data:image/")) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const compact = normalizeBase64(trimmed);
  return compact ? `data:image/jpeg;base64,${compact}` : null;
}

function normalizeBase64(value: string): string | null {
  const compact = value.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!/^[A-Za-z0-9+/=]+$/.test(compact) || compact.length < 32) {
    return null;
  }
  const pad = compact.length % 4 === 0 ? "" : "=".repeat(4 - (compact.length % 4));
  return `${compact}${pad}`;
}

export function persistablePhotoUrl(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }
  if (value.startsWith("data:") || value.length > 2048) {
    return null;
  }
  return value;
}

function extractJsonObject(content: string): unknown {
  const stripped = content.replace(/```json|```/g, "").trim();
  if (!stripped) {
    return null;
  }
  try {
    return JSON.parse(stripped) as unknown;
  } catch {
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1)) as unknown;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function deepseekChat(input: {
  messages: ChatMessage[];
  json?: boolean;
  timeoutMs?: number;
  temperature?: number;
  maxTokens?: number;
  priority?: boolean;
}): Promise<string | null> {
  const apiKey = deepseekApiKey();
  if (!apiKey) {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input.timeoutMs ?? 20_000);

  try {
    const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: deepseekModel(input.priority),
        temperature: input.temperature ?? 0.3,
        max_tokens: input.maxTokens ?? 1200,
        ...(input.json ? { response_format: { type: "json_object" } } : {}),
        messages: input.messages,
      }),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = payload.choices?.[0]?.message?.content?.trim();
    return content || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function deepseekJson(input: {
  messages: ChatMessage[];
  timeoutMs?: number;
  temperature?: number;
  maxTokens?: number;
  priority?: boolean;
}): Promise<unknown> {
  const content = await deepseekChat({ ...input, json: true });
  if (!content) {
    return null;
  }
  return extractJsonObject(content);
}
