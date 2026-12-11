import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { User } from "@/lib/models";
import { verifyAppToken } from "@/lib/app-token";
import { getUserKey } from "@/lib/user-keys";
import { isProvider } from "@/lib/ai-providers";

/**
 * Server-to-server only: a connected app sends the short-lived token it was
 * given, and gets the user's saved key for one provider. The browser never
 * sees the key.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  if (!isProvider(provider)) {
    return NextResponse.json({ error: "Unknown provider" }, { status: 404 });
  }

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const userId = token ? await verifyAppToken(token) : null;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    await dbConnect();
    const user = await User.findById(userId).select("email suspended").lean();
    if (!user || user.suspended) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const key = await getUserKey(user.email, provider);
    if (!key) {
      return NextResponse.json({ error: "No key saved for this provider." }, { status: 404 });
    }
    return NextResponse.json({ key });
  } catch {
    return NextResponse.json({ error: "Could not read the key." }, { status: 500 });
  }
}
