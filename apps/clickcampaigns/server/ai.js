// OpenRouter client — every AI call in the app goes through OpenRouter's
// OpenAI-compatible API, so the studio runs on a server with no local models.
const BASE = () => (process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1").replace(/\/$/, "");

/** Model used whenever a request does not name one. */
export const DEFAULT_MODEL = process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";

const apiKey = () => (process.env.OPENROUTER_API_KEY || "").trim();

function headers() {
  const key = apiKey();
  const result = { "content-type": "application/json" };
  if (key) result.authorization = `Bearer ${key}`;
  // Optional attribution headers OpenRouter uses for its dashboard/rankings.
  result["HTTP-Referer"] = process.env.OPENROUTER_SITE_URL || process.env.APP_URL || "http://localhost:4000";
  result["X-Title"] = process.env.OPENROUTER_APP_NAME || "ClickCampaigns";
  return result;
}

export function providerInfo() {
  return {
    provider: "openrouter",
    url: BASE(),
    defaultModel: DEFAULT_MODEL,
    apiKeySet: Boolean(apiKey()),
  };
}

export async function listModels() {
  try {
    const res = await fetch(`${BASE()}/models`, { headers: headers() });
    if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
    const data = await res.json();
    return (data.data || []).map((model) => ({
      name: model.id,
      size: null,
      family: typeof model.id === "string" && model.id.includes("/") ? model.id.split("/")[0] : undefined,
      parameterSize: model.context_length
        ? `${Math.round(model.context_length / 1000)}k ctx`
        : undefined,
    }));
  } catch (err) {
    return { error: String(err.message || err) };
  }
}

export async function chat({ model, messages, temperature = 0.7, numPredict = 4096, signal }) {
  const key = apiKey();
  if (!key) {
    throw new Error(
      "OPENROUTER_API_KEY is not set. Add it to .env on the server and restart the app."
    );
  }

  const body = {
    model: model || DEFAULT_MODEL,
    messages,
    temperature,
    max_tokens: Math.max(256, Number(numPredict) || 4096),
    stream: false,
  };

  let res;
  try {
    res = await fetch(`${BASE()}/chat/completions`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    throw new Error(`Could not reach OpenRouter: ${err?.message || err}`);
  }

  const raw = await res.text().catch(() => "");
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const detail = data?.error?.message || raw.slice(0, 300) || `HTTP ${res.status}`;
    throw new Error(`OpenRouter chat failed (${res.status}): ${detail}`);
  }
  if (data?.error) {
    throw new Error(`OpenRouter chat failed: ${data.error.message || "unknown error"}`);
  }

  const choice = data?.choices?.[0];
  const content = String(choice?.message?.content ?? "").trim();
  if (!content) {
    const finish = choice?.finish_reason || "unknown";
    if (finish === "length") {
      throw new Error(
        "the model used its whole output budget before writing anything. Raise the response length (max tokens) or choose a model with a larger output limit."
      );
    }
    throw new Error(
      `OpenRouter returned an empty completion (${finish}). Check the model name and the account balance.`
    );
  }
  return content;
}

/** True when a key is configured and OpenRouter answers. */
export async function health() {
  if (!apiKey()) return false;
  try {
    const res = await fetch(`${BASE()}/models`, {
      headers: headers(),
      signal: AbortSignal.timeout(2500),
    });
    return res.ok;
  } catch {
    return false;
  }
}
