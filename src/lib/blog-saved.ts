import { dbConnect } from "./mongodb";
import { User } from "./models";

/** Blog slugs a member saved for later. A database outage gives an empty list. */
export async function getSavedPostSlugs(userId: string): Promise<string[]> {
  try {
    await dbConnect();
    const doc = await User.findById(userId).select("savedPosts").lean();
    return Array.isArray(doc?.savedPosts) ? doc.savedPosts.map(String) : [];
  } catch {
    return [];
  }
}

export async function isPostSaved(userId: string, slug: string): Promise<boolean> {
  const slugs = await getSavedPostSlugs(userId);
  return slugs.includes(slug);
}

/** Adds or removes a post from the reading list and returns the new list. */
export async function setPostSaved(
  userId: string,
  slug: string,
  saved: boolean
): Promise<string[]> {
  await dbConnect();
  const update = saved
    ? { $addToSet: { savedPosts: slug } }
    : { $pull: { savedPosts: slug } };
  const doc = await User.findByIdAndUpdate(userId, update, { new: true })
    .select("savedPosts")
    .lean();
  return Array.isArray(doc?.savedPosts) ? doc.savedPosts.map(String) : [];
}
