import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { addSave, getSaves, removeSave } from "@/lib/reel-signal/saves";

const KINDS = new Set(["video", "channel"]);
const ID = /^[A-Za-z0-9_-]{6,40}$/;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ items: await getSaves(user.email) });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as {
    kind?: string;
    youtubeId?: string;
    title?: string;
    subtitle?: string;
    thumbnail?: string;
  } | null;

  if (
    !body ||
    !body.kind ||
    !KINDS.has(body.kind) ||
    !body.youtubeId ||
    !ID.test(body.youtubeId) ||
    !body.title?.trim()
  ) {
    return NextResponse.json({ error: "Invalid save" }, { status: 400 });
  }

  await addSave(user.email, {
    kind: body.kind as "video" | "channel",
    youtubeId: body.youtubeId,
    title: body.title.trim().slice(0, 300),
    subtitle: (body.subtitle ?? "").trim().slice(0, 300),
    thumbnail: (body.thumbnail ?? "").slice(0, 1000),
  });

  return NextResponse.json({ saved: true });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind") ?? "";
  const id = searchParams.get("id") ?? "";

  if (!KINDS.has(kind) || !ID.test(id)) {
    return NextResponse.json({ error: "Invalid save" }, { status: 400 });
  }

  await removeSave(user.email, kind as "video" | "channel", id);
  return NextResponse.json({ saved: false });
}
