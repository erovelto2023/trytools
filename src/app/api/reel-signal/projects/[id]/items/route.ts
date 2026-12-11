import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  addChannelToProject,
  addCommentToProject,
  addKeywordToProject,
  addVideoToProject,
  PROJECT_KINDS,
  ProjectError,
  removeProjectItem,
  type ProjectItemKind,
} from "@/lib/reel-signal/projects";
import { YoutubeError } from "@/lib/reel-signal/youtube";

const ID = /^[A-Za-z0-9_-]{6,40}$/;
const COMMENT_ID = /^[A-Za-z0-9_-]{1,120}$/;

function isKind(value: string): value is ProjectItemKind {
  return (PROJECT_KINDS as string[]).includes(value);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as {
    kind?: unknown;
    videoId?: unknown;
    channelId?: unknown;
    keyword?: unknown;
    videos?: unknown;
    views?: unknown;
    videoTitle?: unknown;
    commentId?: unknown;
    author?: unknown;
    text?: unknown;
    likes?: unknown;
    publishedAt?: unknown;
  } | null;

  const kind = typeof body?.kind === "string" && body.kind ? body.kind : "video";
  if (!isKind(kind)) {
    return NextResponse.json({ error: "Unknown project item." }, { status: 400 });
  }

  try {
    if (kind === "video") {
      const videoId = typeof body?.videoId === "string" ? body.videoId.trim() : "";
      if (!ID.test(videoId)) {
        return NextResponse.json({ error: "Invalid video." }, { status: 400 });
      }
      const result = await addVideoToProject(user.email, id, videoId);
      return NextResponse.json(result);
    }

    if (kind === "channel") {
      const channelId = typeof body?.channelId === "string" ? body.channelId.trim() : "";
      if (!ID.test(channelId)) {
        return NextResponse.json({ error: "Invalid channel." }, { status: 400 });
      }
      const result = await addChannelToProject(user.email, id, channelId);
      return NextResponse.json(result);
    }

    if (kind === "keyword") {
      const keyword = typeof body?.keyword === "string" ? body.keyword.trim().slice(0, 120) : "";
      if (!keyword) {
        return NextResponse.json({ error: "Invalid keyword." }, { status: 400 });
      }
      const result = await addKeywordToProject(
        user.email,
        id,
        keyword,
        Number(body?.videos ?? 0),
        Number(body?.views ?? 0)
      );
      return NextResponse.json(result);
    }

    const videoId = typeof body?.videoId === "string" ? body.videoId.trim() : "";
    const commentId = typeof body?.commentId === "string" ? body.commentId.trim() : "";
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, 2000) : "";
    if (!ID.test(videoId) || !COMMENT_ID.test(commentId) || !text) {
      return NextResponse.json({ error: "Invalid comment." }, { status: 400 });
    }

    const result = await addCommentToProject(user.email, id, {
      videoId,
      videoTitle: typeof body?.videoTitle === "string" ? body.videoTitle : "",
      commentId,
      author: typeof body?.author === "string" ? body.author : "",
      text,
      likes: Number(body?.likes ?? 0),
      publishedAt: typeof body?.publishedAt === "string" ? body.publishedAt : "",
    });
    return NextResponse.json(result);
  } catch (cause) {
    if (cause instanceof ProjectError) {
      return NextResponse.json({ error: cause.message }, { status: cause.status });
    }
    if (cause instanceof YoutubeError) {
      return NextResponse.json({ error: cause.message }, { status: 502 });
    }
    return NextResponse.json({ error: "Could not add the item." }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind") ?? "video";
  const ref = (searchParams.get("id") ?? searchParams.get("videoId") ?? "").trim();

  if (!isKind(kind) || !ref || ref.length > 200) {
    return NextResponse.json({ error: "Invalid item." }, { status: 400 });
  }
  if ((kind === "video" || kind === "channel") && !ID.test(ref)) {
    return NextResponse.json({ error: "Invalid item." }, { status: 400 });
  }

  const project = await removeProjectItem(user.email, id, kind, ref);
  if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });

  return NextResponse.json({ removed: true, counts: project.counts });
}
