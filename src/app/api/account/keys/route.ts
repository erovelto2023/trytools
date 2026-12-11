import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isProvider } from "@/lib/ai-providers";
import { deleteUserKey, listUserKeys, saveUserKey } from "@/lib/user-keys";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ keys: await listUserKeys(user.email) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as {
    provider?: string;
    key?: string;
  } | null;

  const provider = body?.provider ?? "";
  const key = (body?.key ?? "").trim();

  if (!isProvider(provider)) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 400 });
  }
  if (key.length < 20 || key.length > 300 || /\s/.test(key)) {
    return NextResponse.json({ error: "That does not look like an API key." }, { status: 400 });
  }

  try {
    const saved = await saveUserKey(user.email, provider, key);
    return NextResponse.json({ key: saved });
  } catch {
    return NextResponse.json({ error: "Could not save the key." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const provider = new URL(request.url).searchParams.get("provider") ?? "";
  if (!isProvider(provider)) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 400 });
  }

  await deleteUserKey(user.email, provider);
  return NextResponse.json({ removed: true });
}
