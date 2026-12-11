import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { generateText, isTextProvider, TEXT_PROVIDER_IDS, type TextProviderId } from "@/lib/ai-text";
import { providerName } from "@/lib/ai-providers";
import { getProject, PROJECT_SYSTEM, projectPrompt, saveProjectResult } from "@/lib/reel-signal/projects";
import { getUserKey } from "@/lib/user-keys";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const project = await getProject(user.email, id);
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
  if (project.items.length === 0) {
    return NextResponse.json({ error: "Add at least one video first." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as { provider?: unknown } | null;
  const requested = typeof body?.provider === "string" ? body.provider : "";
  if (requested && !isTextProvider(requested)) {
    return NextResponse.json({ error: "Unknown AI provider." }, { status: 400 });
  }

  let provider: TextProviderId | null = isTextProvider(requested) ? requested : null;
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
          "Add an OpenAI, OpenRouter, Anthropic or Google key on your dashboard, then run the project again.",
      },
      { status: 400 }
    );
  }

  try {
    const text = await generateText(provider, key, PROJECT_SYSTEM, projectPrompt(project));
    const saved = await saveProjectResult(user.email, project.id, provider, text);
    return NextResponse.json({
      text,
      provider,
      label: providerName(provider),
      at: saved?.resultAt ?? null,
    });
  } catch (cause) {
    return NextResponse.json(
      { error: cause instanceof Error ? cause.message : "The AI call failed." },
      { status: 502 }
    );
  }
}
