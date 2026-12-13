import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";
import { isCardBackImage } from "@/lib/card-back";

/** Returns the card back saved on the account, or "" when there is none. */
export async function GET() {
  const session = await getCurrentUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await dbConnect();
    const record = await User.findById(session.id).select("cardBack").lean();
    return NextResponse.json({ image: record?.cardBack ?? "" });
  } catch (cause) {
    console.error("[card-back] read failed", cause);
    return NextResponse.json({ error: "Could not load your card back." }, { status: 500 });
  }
}

/** Saves a small image data URL, or clears the card back with "". */
export async function PUT(request: Request) {
  const session = await getCurrentUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.image !== "string") {
    return NextResponse.json({ error: "Send an image." }, { status: 400 });
  }

  const image = body.image.replace(/\s+/g, "");
  if (!isCardBackImage(image)) {
    return NextResponse.json(
      { error: "That picture is too large or not an image. Use a JPG, PNG or WebP file." },
      { status: 400 }
    );
  }

  try {
    await dbConnect();
    await User.updateOne({ _id: session.id }, { $set: { cardBack: image } });
    return NextResponse.json({ image });
  } catch (cause) {
    console.error("[card-back] save failed", cause);
    return NextResponse.json({ error: "Could not save your card back." }, { status: 500 });
  }
}
