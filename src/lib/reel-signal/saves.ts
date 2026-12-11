import { dbConnect } from "@/lib/mongodb";
import { ReelSignalSave } from "@/lib/models";

export type SavedItem = {
  kind: "video" | "channel";
  youtubeId: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  createdAt: string;
};

export async function getSaves(email: string): Promise<SavedItem[]> {
  try {
    await dbConnect();
    const rows = await ReelSignalSave.find({ userEmail: email }).sort({ createdAt: -1 }).limit(200).lean();
    return rows.map((row) => ({
      kind: row.kind,
      youtubeId: row.youtubeId,
      title: row.title,
      subtitle: row.subtitle,
      thumbnail: row.thumbnail,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}

export async function getSavedIds(email: string, kind: "video" | "channel"): Promise<Set<string>> {
  try {
    await dbConnect();
    const rows = await ReelSignalSave.find({ userEmail: email, kind }).select("youtubeId").lean();
    return new Set(rows.map((row) => row.youtubeId));
  } catch {
    return new Set();
  }
}

export async function isSaved(
  email: string,
  kind: "video" | "channel",
  youtubeId: string
): Promise<boolean> {
  try {
    await dbConnect();
    return Boolean(await ReelSignalSave.exists({ userEmail: email, kind, youtubeId }));
  } catch {
    return false;
  }
}

export async function addSave(email: string, item: Omit<SavedItem, "createdAt">): Promise<void> {
  await dbConnect();
  await ReelSignalSave.updateOne(
    { userEmail: email, kind: item.kind, youtubeId: item.youtubeId },
    {
      $set: {
        title: item.title,
        subtitle: item.subtitle,
        thumbnail: item.thumbnail,
      },
      $setOnInsert: { userEmail: email, kind: item.kind, youtubeId: item.youtubeId },
    },
    { upsert: true }
  );
}

export async function removeSave(
  email: string,
  kind: "video" | "channel",
  youtubeId: string
): Promise<void> {
  await dbConnect();
  await ReelSignalSave.deleteOne({ userEmail: email, kind, youtubeId });
}
