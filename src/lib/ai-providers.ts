/** AI providers a user can connect with their own key. Safe for client code. */

export type AiProviderKind = "text" | "audio" | "image";

export type AiProvider = {
  id: string;
  name: string;
  kind: AiProviderKind;
  hint: string;
  docs: string;
};

export const AI_PROVIDERS: AiProvider[] = [
  {
    id: "openai",
    name: "OpenAI (ChatGPT)",
    kind: "text",
    hint: "sk-…",
    docs: "https://platform.openai.com/api-keys",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    kind: "text",
    hint: "sk-or-…",
    docs: "https://openrouter.ai/keys",
  },
  {
    id: "anthropic",
    name: "Anthropic (Claude)",
    kind: "text",
    hint: "sk-ant-…",
    docs: "https://console.anthropic.com/settings/keys",
  },
  {
    id: "google",
    name: "Google Gemini",
    kind: "text",
    hint: "AIza…",
    docs: "https://aistudio.google.com/app/apikey",
  },
  {
    id: "elevenlabs",
    name: "ElevenLabs (audiobooks)",
    kind: "audio",
    hint: "sk_…",
    docs: "https://elevenlabs.io/app/settings/api-keys",
  },
  {
    id: "stability",
    name: "Stability AI (images)",
    kind: "image",
    hint: "sk-…",
    docs: "https://platform.stability.ai/account/keys",
  },
  {
    id: "ideogram",
    name: "Ideogram (images)",
    kind: "image",
    hint: "…",
    docs: "https://ideogram.ai/manage-api",
  },
  {
    id: "fal",
    name: "fal.ai (Flux images)",
    kind: "image",
    hint: "…",
    docs: "https://fal.ai/dashboard/keys",
  },
  {
    id: "replicate",
    name: "Replicate (images)",
    kind: "image",
    hint: "r8_…",
    docs: "https://replicate.com/account/api-tokens",
  },
];

export const PROVIDER_KINDS: { id: AiProviderKind; label: string }[] = [
  { id: "text", label: "Text and chat" },
  { id: "audio", label: "Audio and audiobooks" },
  { id: "image", label: "Image generation" },
];

export function isProvider(value: string): boolean {
  return AI_PROVIDERS.some((provider) => provider.id === value);
}

export function providerName(id: string): string {
  return AI_PROVIDERS.find((provider) => provider.id === id)?.name ?? id;
}
