import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";
import { getTool } from "@/lib/tools";

export async function GET() {
  const session = await getCurrentUser();
  if (!session) return NextResponse.json({ favorites: [] });

  try {
    await dbConnect();
    const user = await User.findById(session.id).select("favorites").lean();
    return NextResponse.json({ favorites: user?.favorites ?? [] });
  } catch {
    return NextResponse.json({ favorites: [] });
  }
}

export async function POST(request: Request) {
  const session = await getCurrentUser();
  if (!session) {
    return NextResponse.json({ error: "Sign in to save tools." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const slug = String(body.slug ?? "");

    if (!getTool(slug)) {
      return NextResponse.json({ error: "Unknown tool." }, { status: 400 });
    }

    await dbConnect();
    const user = await User.findById(session.id);
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const saved = user.favorites.includes(slug);
    user.favorites = saved
      ? user.favorites.filter((item) => item !== slug)
      : [...user.favorites, slug];
    await user.save();

    return NextResponse.json({ saved: !saved, favorites: user.favorites });
  } catch (error) {
    console.error("[favorites]", error);
    return NextResponse.json({ error: "Could not update favourites." }, { status: 500 });
  }
}
