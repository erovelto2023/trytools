import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getTool } from "@/lib/tools";
import { getCurrentUser } from "@/lib/auth";
import { saveHelpfulVote, toolHelpfulKey } from "@/lib/helpful";

const VOTER_COOKIE = "tt_voter";

/** One "Helpful" vote per visitor, saved in the same table as blog votes. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  if (!slug) {
    return NextResponse.json({ error: "Missing tool." }, { status: 400 });
  }

  try {
    const tool = getTool(slug);
    if (!tool || tool.adminOnly) {
      return NextResponse.json({ error: "This tool is not open." }, { status: 404 });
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

    const result = await saveHelpfulVote(toolHelpfulKey(tool.slug), voter, true);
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
    console.error("[tools/helpful POST]", error);
    return NextResponse.json(
      { error: "Could not save your vote. Please try again." },
      { status: 500 }
    );
  }
}
