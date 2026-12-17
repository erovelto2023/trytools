import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getPostBySlug } from "@/lib/blog";
import { getCurrentUser } from "@/lib/auth";
import { getHelpfulCounts, saveHelpfulVote } from "@/lib/helpful";

const VOTER_COOKIE = "tt_voter";

export async function GET(request: Request) {
  const slug = (new URL(request.url).searchParams.get("slug") ?? "").trim();
  if (!slug) {
    return NextResponse.json({ error: "Missing post." }, { status: 400 });
  }
  const counts = await getHelpfulCounts(slug);
  return NextResponse.json({ counts });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { slug?: unknown; helpful?: unknown }
    | null;
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const helpful = body?.helpful;

  if (!slug || typeof helpful !== "boolean") {
    return NextResponse.json({ error: "Missing post or answer." }, { status: 400 });
  }

  try {
    const post = await getPostBySlug(slug);
    if (!post) {
      return NextResponse.json({ error: "This post is not open." }, { status: 404 });
    }

    const user = await getCurrentUser();
    const jar = await cookies();
    let guestToken = jar.get(VOTER_COOKIE)?.value ?? "";
    let freshGuestToken = false;
    if (!user && !/^[a-f0-9]{24,64}$/i.test(guestToken)) {
      guestToken = randomBytes(16).toString("hex");
      freshGuestToken = true;
    }
    const voter = user ? `user:${user.id}` : `anon:${guestToken}`;

    const result = await saveHelpfulVote(slug, voter, helpful);
    const response = NextResponse.json({
      ok: true,
      counts: result.counts,
      alreadyVoted: result.alreadyVoted,
    });
    if (freshGuestToken) {
      response.cookies.set(VOTER_COOKIE, guestToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return response;
  } catch (error) {
    console.error("[blog/helpful POST]", error);
    return NextResponse.json(
      { error: "Could not save your answer. Please try again." },
      { status: 500 }
    );
  }
}
