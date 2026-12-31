import { isValidObjectId } from "mongoose";
import { dbConnect, safeDb } from "./mongodb";
import { Comment, type CommentStatus } from "./models";

/** Tool tips share the comment table with blog comments, so the key gets a prefix. */
export const toolTipKey = (slug: string) => `tool:${slug}`;

/** Tips on a weekly community challenge, one thread per challenge and week. */
export const communityTalkKey = (challengeId: string, week: string) =>
  `community:${challengeId}:${week}`;

/**
 * A small limit for new comments and tips: 5 in 10 minutes for each member.
 * Each route makes its own limiter, so the routes keep separate counts.
 */
export function commentLimiter() {
  const windowMs = 10 * 60 * 1000;
  const hits = new Map<string, number[]>();
  return (userId: string, now = Date.now()): boolean => {
    const recent = (hits.get(userId) ?? []).filter((at) => now - at < windowMs);
    recent.push(now);
    hits.set(userId, recent);
    return recent.length > 5;
  };
}

export type PublicComment = {
  id: string;
  name: string;
  body: string;
  createdAt: string;
};

export type AdminComment = PublicComment & {
  postSlug: string;
  userId: string;
  email: string;
  status: CommentStatus;
};

function toPublic(doc: {
  _id: unknown;
  name: string;
  body: string;
  createdAt?: Date;
}): PublicComment {
  return {
    id: String(doc._id),
    name: doc.name,
    body: doc.body,
    createdAt: (doc.createdAt ?? new Date()).toISOString(),
  };
}

/** Approved comments for one post, newest first. */
export async function listApprovedComments(slug: string, limit = 100): Promise<PublicComment[]> {
  const clean = slug.trim();
  if (!clean) return [];
  return safeDb(async () => {
    const docs = await Comment.find({ postSlug: clean, status: "approved" })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return docs.map(toPublic);
  }, []);
}

/** All comments for the admin list, newest first. */
export async function listAdminComments(status?: string): Promise<AdminComment[]> {
  const filter: Record<string, unknown> = {};
  if (status === "pending" || status === "approved" || status === "rejected") {
    filter.status = status;
  }
  return safeDb(async () => {
    const docs = await Comment.find(filter).sort({ createdAt: -1 }).limit(500).lean();
    return docs.map((doc) => ({
      ...toPublic(doc),
      postSlug: doc.postSlug,
      userId: doc.userId ?? "",
      email: doc.email ?? "",
      status: doc.status,
    }));
  }, []);
}

export async function addComment(input: {
  postSlug: string;
  userId: string;
  name: string;
  email: string;
  body: string;
}): Promise<void> {
  await dbConnect();
  await Comment.create({
    postSlug: input.postSlug,
    userId: input.userId,
    name: input.name.slice(0, 80) || "Reader",
    email: (input.email ?? "").toLowerCase().slice(0, 200),
    body: input.body,
    status: "pending",
  });
}

export async function setCommentStatus(
  id: string,
  status: CommentStatus
): Promise<boolean> {
  if (!isValidObjectId(id)) return false;
  await dbConnect();
  const doc = await Comment.findByIdAndUpdate(id, { $set: { status } }, { new: true })
    .select("_id")
    .lean();
  return Boolean(doc);
}

export async function removeComment(id: string): Promise<boolean> {
  if (!isValidObjectId(id)) return false;
  await dbConnect();
  const doc = await Comment.findByIdAndDelete(id).select("_id").lean();
  return Boolean(doc);
}
