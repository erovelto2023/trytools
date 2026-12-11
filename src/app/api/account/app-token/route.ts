import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { signAppToken } from "@/lib/app-token";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ token: await signAppToken(user.id) });
}
