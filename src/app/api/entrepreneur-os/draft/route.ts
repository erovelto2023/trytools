import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { generateText, isTextProvider, TEXT_PROVIDER_IDS, type TextProviderId } from "@/lib/ai-text";
import { providerName } from "@/lib/ai-providers";
import { getUserKey } from "@/lib/user-keys";

export const dynamic = "force-dynamic";

const SYSTEM_PROMPT =
  "You are a careful small-business writing assistant. Follow the user's prompt exactly. Use only the facts and rules in it. Do not invent names, prices, numbers, testimonials, reviews, statistics or results. Mark any missing fact as [VERIFY]. Avoid exaggerated claims and words the prompt says to avoid. Return only the finished draft, with no commentary about these instructions.";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in and add an AI provider key on your dashboard to use Draft with AI." },
      { status: 401 }
    );
  }

  const body = (await request.json().catch(() => null)) as
    | { prompt?: unknown; provider?: unknown }
    | null;
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return NextResponse.json({ error: "Copy or build a prompt first." }, { status: 400 });
  }
  if (prompt.length > 40_000) {
    return NextResponse.json({ error: "This prompt is too long to send." }, { status: 400 });
  }

  const requested = typeof body?.provider === "string" ? body.provider : "";
  let provider: TextProviderId | null = isTextProvider(requested) ? requested : null;
  if (requested && !provider) {
    return NextResponse.json({ error: "Unknown AI provider." }, { status: 400 });
  }
  let key = "";

  if (provider) {
    key = (await getUserKey(user.email, provider)) ?? "";
  } else {
    for (const candidate of TEXT_PROVIDER_IDS) {
      const found = await getUserKey(user.email, candidate);
      if (found) {
        provider = candidate;
        key = found;
        break;
      }
    }
  }

  if (!provider || !key) {
    return NextResponse.json(
      {
        error:
          "Add an OpenAI, OpenRouter, Anthropic or Google key on your dashboard, then click Draft with AI again.",
      },
      { status: 400 }
    );
  }

  try {
    const text = await generateText(provider, key, SYSTEM_PROMPT, prompt);
    return NextResponse.json({ text, provider, label: providerName(provider) });
  } catch (cause) {
    return NextResponse.json(
      { error: cause instanceof Error ? cause.message : "The AI call failed." },
      { status: 502 }
    );
  }
}
