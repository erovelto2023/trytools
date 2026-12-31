import { safeDb, dbConnect } from "./mongodb";
import { PostHelpful } from "./models";

export type HelpfulCounts = { yes: number; no: number };

/** Tool votes live in the same table as blog votes, so the key gets a prefix. */
export const toolHelpfulKey = (slug: string) => `tool:${slug}`;

/** How many people said the tool helped. */
export async function getToolHelpfulCount(slug: string): Promise<number> {
  return safeDb(async () => {
    return PostHelpful.countDocuments({ slug: toolHelpfulKey(slug), helpful: true });
  }, 0);
}

/** How many readers said the post helped, and how many said it did not. */
export async function getHelpfulCounts(slug: string): Promise<HelpfulCounts> {
  return safeDb(async () => {
    const [yes, no] = await Promise.all([
      PostHelpful.countDocuments({ slug, helpful: true }),
      PostHelpful.countDocuments({ slug, helpful: false }),
    ]);
    return { yes, no };
  }, { yes: 0, no: 0 });
}

/** Saves one reader's answer. A second answer from the same reader is ignored. */
export async function saveHelpfulVote(
  slug: string,
  voter: string,
  helpful: boolean
): Promise<{ counts: HelpfulCounts; alreadyVoted: boolean }> {
  await dbConnect();
  const existing = await PostHelpful.findOne({ slug, voter }).lean();
  let alreadyVoted = Boolean(existing);
  if (!existing) {
    try {
      await PostHelpful.create({ slug, voter, helpful });
    } catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error;
      alreadyVoted = true;
    }
  }
  const counts = await getHelpfulCounts(slug);
  return { counts, alreadyVoted };
}
