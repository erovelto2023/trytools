/** Server-only text calls with a user's own key. No SDK and no shared key. */

export type TextProviderId = "openai" | "openrouter" | "anthropic" | "google";

export const TEXT_PROVIDER_IDS: TextProviderId[] = [
  "openai",
  "openrouter",
  "anthropic",
  "google",
];

export function isTextProvider(value: string): value is TextProviderId {
  return (TEXT_PROVIDER_IDS as string[]).includes(value);
}

const LABELS: Record<TextProviderId, string> = {
  openai: "OpenAI",
  openrouter: "OpenRouter",
  anthropic: "Anthropic",
  google: "Google",
};

type ErrorBody = { error?: { message?: string } | string; message?: string };

function errorDetail(body: ErrorBody | null): string {
  if (!body) return "";
  const value =
    typeof body.error === "string" ? body.error : body.error?.message || body.message || "";
  return String(value).replace(/\s+/g, " ").slice(0, 300);
}

async function post(
  label: string,
  url: string,
  headers: Record<string, string>,
  body: unknown
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60000),
    });
  } catch {
    throw new Error("The AI provider could not be reached. Try again.");
  }

  const payload = (await response.json().catch(() => null)) as ErrorBody | null;
  if (!response.ok) {
    const detail = errorDetail(payload);
    throw new Error(
      `${label} returned ${response.status}${detail ? `: ${detail}` : ""}`
    );
  }
  return payload;
}

function clean(text: string | undefined): string {
  return String(text ?? "").trim();
}

export async function generateText(
  provider: TextProviderId,
  key: string,
  system: string,
  user: string
): Promise<string> {
  if (provider === "openai" || provider === "openrouter") {
    const base =
      provider === "openai"
        ? process.env.OPENAI_BASE_URL || "https://api.openai.com/v1"
        : process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
    const model =
      provider === "openai"
        ? process.env.OPENAI_MODEL || "gpt-4o-mini"
        : process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
    const headers: Record<string, string> = { authorization: `Bearer ${key}` };
    if (provider === "openrouter") {
      headers["HTTP-Referer"] = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
      headers["X-Title"] = "ReelSignal";
    }

    const payload = (await post(
      LABELS[provider],
      `${base.replace(/\/+$/, "")}/chat/completions`,
      headers,
      {
        model,
        temperature: 0.4,
        max_tokens: 2500,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }
    )) as { choices?: { message?: { content?: string } }[] } | null;

    const text = clean(payload?.choices?.[0]?.message?.content);
    if (!text) throw new Error("The AI provider returned an empty answer.");
    return text;
  }

  if (provider === "anthropic") {
    const base = process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com/v1";
    const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5";
    const payload = (await post(
      LABELS.anthropic,
      `${base.replace(/\/+$/, "")}/messages`,
      { "x-api-key": key, "anthropic-version": "2023-06-01" },
      {
        model,
        max_tokens: 2500,
        system,
        messages: [{ role: "user", content: user }],
      }
    )) as { content?: { text?: string }[] } | null;

    const text = clean(payload?.content?.map((part) => part.text ?? "").join(""));
    if (!text) throw new Error("The AI provider returned an empty answer.");
    return text;
  }

  const base = process.env.GOOGLE_BASE_URL || "https://generativelanguage.googleapis.com/v1beta";
  const model = process.env.GOOGLE_MODEL || "gemini-2.5-flash";
  const payload = (await post(
    LABELS.google,
    `${base.replace(/\/+$/, "")}/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
    {},
    {
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 2500 },
    }
  )) as { candidates?: { content?: { parts?: { text?: string }[] } }[] } | null;

  const text = clean(
    payload?.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("")
  );
  if (!text) throw new Error("The AI provider returned an empty answer.");
  return text;
}
