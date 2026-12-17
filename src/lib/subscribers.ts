import { randomBytes } from "node:crypto";
import { dbConnect, safeDb } from "./mongodb";
import { Subscriber } from "./models";

export type SubscriberRow = {
  id: string;
  email: string;
  status: "subscribed" | "unsubscribed";
  source: string;
  createdAt: string;
  token: string;
};

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

/**
 * Adds an email address to the blog list. A reader who is already on the list
 * stays on it, and an address that left before is added again.
 */
export async function addSubscriber(
  email: string,
  source = "blog"
): Promise<{ ok: boolean; existing: boolean; token: string }> {
  const clean = normalizeEmail(email);
  if (!isEmail(clean)) return { ok: false, existing: false, token: "" };

  await dbConnect();
  const existing = await Subscriber.findOne({ email: clean }).select("status token").lean();
  if (existing && existing.status === "subscribed") {
    return { ok: true, existing: true, token: existing.token ?? "" };
  }

  const token = existing?.token || randomBytes(16).toString("hex");
  await Subscriber.findOneAndUpdate(
    { email: clean },
    {
      $set: { status: "subscribed", source: source.slice(0, 60) || "blog" },
      $setOnInsert: { email: clean, token },
    },
    { upsert: true, setDefaultsOnInsert: true }
  );
  return { ok: true, existing: false, token };
}

/** Marks the reader with this token as unsubscribed. Returns the email, or null. */
export async function unsubscribeByToken(token: string): Promise<string | null> {
  const clean = token.trim();
  if (!clean) return null;
  return safeDb(async () => {
    const doc = await Subscriber.findOneAndUpdate(
      { token: clean },
      { $set: { status: "unsubscribed" } },
      { new: true }
    )
      .select("email")
      .lean();
    return doc?.email ?? null;
  }, null);
}

export async function listSubscribers(limit = 2000): Promise<SubscriberRow[]> {
  return safeDb(async () => {
    const docs = await Subscriber.find().sort({ createdAt: -1 }).limit(limit).lean();
    return docs.map((doc) => ({
      id: String(doc._id),
      email: doc.email,
      status: doc.status,
      source: doc.source ?? "blog",
      createdAt: (doc.createdAt ?? new Date()).toISOString(),
      token: doc.token ?? "",
    }));
  }, []);
}

export async function subscriberCounts(): Promise<{ subscribed: number; unsubscribed: number }> {
  return safeDb(async () => {
    const [subscribed, unsubscribed] = await Promise.all([
      Subscriber.countDocuments({ status: "subscribed" }),
      Subscriber.countDocuments({ status: "unsubscribed" }),
    ]);
    return { subscribed, unsubscribed };
  }, { subscribed: 0, unsubscribed: 0 });
}
