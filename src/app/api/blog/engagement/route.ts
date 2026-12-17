import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getPostBySlug } from "@/lib/blog";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { EngagementResponse } from "@/lib/models";
import {
  gradeQuiz,
  summarizeResponses,
  validateAnswers,
  type EngagementAnswer,
  type PostEngagement,
  type StoredResponse,
} from "@/lib/engagement";

const VOTER_COOKIE = "tt_voter";

async function loadResponses(engagementId: string): Promise<StoredResponse[]> {
  const rows = await EngagementResponse.find({ engagementId }).select("answers").lean();
  return rows.map((row) => {
    const answers = (row as { answers?: unknown }).answers;
    return { answers: Array.isArray(answers) ? (answers as EngagementAnswer[]) : [] };
  });
}

function findEngagement(
  engagements: PostEngagement[],
  engagementId: string
): PostEngagement | undefined {
  return engagements.find((item) => item.id === engagementId);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug") ?? "").trim();
  const engagementId = (url.searchParams.get("id") ?? "").trim();

  if (!slug || !engagementId) {
    return NextResponse.json({ error: "Missing post or item." }, { status: 400 });
  }

  try {
    const post = await getPostBySlug(slug);
    const engagement = post ? findEngagement(post.engagements, engagementId) : undefined;
    if (!post || !engagement) {
      return NextResponse.json({ error: "This item is not open." }, { status: 404 });
    }

    await dbConnect();
    const responses = await loadResponses(engagementId);
    return NextResponse.json({ results: summarizeResponses(engagement, responses) });
  } catch (error) {
    console.error("[blog/engagement GET]", error);
    return NextResponse.json({ error: "Could not load results." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { postSlug?: unknown; engagementId?: unknown; answers?: unknown }
    | null;
  const slug = typeof body?.postSlug === "string" ? body.postSlug.trim() : "";
  const engagementId = typeof body?.engagementId === "string" ? body.engagementId.trim() : "";

  if (!slug || !engagementId) {
    return NextResponse.json({ error: "Missing post or item." }, { status: 400 });
  }

  try {
    const post = await getPostBySlug(slug);
    const engagement = post ? findEngagement(post.engagements, engagementId) : undefined;
    if (!post || !engagement) {
      return NextResponse.json({ error: "This item is not open." }, { status: 404 });
    }

    const checked = validateAnswers(engagement, body?.answers);
    if (!checked.ok) {
      return NextResponse.json({ error: checked.error }, { status: 400 });
    }

    await dbConnect();
    const user = await getCurrentUser();
    const jar = await cookies();
    let guestToken = jar.get(VOTER_COOKIE)?.value ?? "";
    let freshGuestToken = false;
    if (!user && !/^[a-f0-9]{24,64}$/i.test(guestToken)) {
      guestToken = randomBytes(16).toString("hex");
      freshGuestToken = true;
    }
    const voter = user ? `user:${user.id}` : `anon:${guestToken}`;

    const existing = await EngagementResponse.findOne({ engagementId, voter }).lean();
    if (existing) {
      const responses = await loadResponses(engagementId);
      return NextResponse.json({
        ok: true,
        alreadyVoted: true,
        results: summarizeResponses(engagement, responses),
        grade: gradeQuiz(engagement, checked.answers),
      });
    }

    try {
      await EngagementResponse.create({
        postSlug: slug,
        engagementId,
        kind: engagement.kind,
        voter,
        answers: checked.answers,
      });
    } catch (error) {
      const code = (error as { code?: number })?.code;
      if (code !== 11000) throw error;
      // The same voter sent two requests at once. The first one was saved.
    }

    const responses = await loadResponses(engagementId);
    const response = NextResponse.json({
      ok: true,
      results: summarizeResponses(engagement, responses),
      grade: gradeQuiz(engagement, checked.answers),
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
    console.error("[blog/engagement POST]", error);
    return NextResponse.json(
      { error: "Could not save your answer. Please try again." },
      { status: 500 }
    );
  }
}
