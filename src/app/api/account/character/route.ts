import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { characterById } from "@/lib/characters";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";

export const dynamic = "force-dynamic";

/** Saves the studio-cast character this member plays as. An empty id clears it. */
export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to pick an avatar." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { characterId?: unknown } | null;
  const id = String(body?.characterId ?? "").trim().slice(0, 40);
  if (id && !characterById(id)) {
    return NextResponse.json({ error: "Pick a character from the cast." }, { status: 400 });
  }

  try {
    await dbConnect();
    await User.updateOne({ _id: session.id }, { $set: { characterId: id } });
    const person = characterById(id);
    return NextResponse.json({
      characterId: id,
      character: person ? { id: person.id, name: person.name } : null,
    });
  } catch (cause) {
    console.error("[profile] character failed", cause);
    return NextResponse.json({ error: "Could not save your avatar." }, { status: 500 });
  }
}
