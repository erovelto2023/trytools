import { dbConnect, safeDb } from "./mongodb";
import { ChallengeEntry, User } from "./models";
import { boardName } from "./board-name";
import {
  WEEKLY_CHALLENGES,
  doneDaysInWeek,
  getChallenge,
  isChallengeDone,
  weekDayKeys,
} from "./community";

export type Finisher = {
  name: string;
  /** The public profile link, when the person has one. */
  href: string;
};

/** The signed-in person's days for one week, keyed by challenge id. */
export async function getWeekEntries(
  userId: string,
  week: string
): Promise<Record<string, string[]>> {
  return safeDb(async () => {
    const docs = await ChallengeEntry.find({ userId, week }).select("challengeId days").lean();
    const map: Record<string, string[]> = {};
    for (const doc of docs) {
      map[doc.challengeId] = doneDaysInWeek(week, doc.days ?? []);
    }
    return map;
  }, {});
}

/** The saved days of one entry that fall in the week. */
async function readDays(userId: string, week: string, challengeId: string): Promise<string[]> {
  const doc = await ChallengeEntry.findOne({ userId, challengeId, week }).select("days").lean();
  return doneDaysInWeek(week, doc?.days ?? []);
}

/** Adds the person to a challenge for the week. A second call keeps one entry. */
export async function joinChallenge(
  userId: string,
  week: string,
  challengeId: string
): Promise<string[]> {
  await dbConnect();
  await ChallengeEntry.updateOne(
    { userId, challengeId, week },
    { $setOnInsert: { userId, challengeId, week, days: [] } },
    { upsert: true }
  );
  return readDays(userId, week, challengeId);
}

/** Marks one day of the week. Other days and repeat marks do not change it. */
export async function markChallengeDay(
  userId: string,
  week: string,
  challengeId: string,
  day: string
): Promise<string[]> {
  if (!weekDayKeys(week).includes(day)) {
    throw new Error("That day is not in this week.");
  }
  await dbConnect();
  await ChallengeEntry.updateOne(
    { userId, challengeId, week },
    { $setOnInsert: { userId, challengeId, week }, $addToSet: { days: day } },
    { upsert: true }
  );
  return readDays(userId, week, challengeId);
}

/** People who reached the goal this week, for each challenge. */
export async function getFinishers(week: string): Promise<Record<string, Finisher[]>> {
  return safeDb(async () => {
    const goals = new Map(WEEKLY_CHALLENGES.map((item) => [item.id, item.goal]));
    const docs = await ChallengeEntry.find({ week })
      .select("userId challengeId days updatedAt")
      .sort({ updatedAt: 1 })
      .lean();

    const finished = docs.filter((doc) => {
      const goal = goals.get(doc.challengeId);
      return goal !== undefined && isChallengeDone(week, doc.days ?? [], goal);
    });

    const ids = [...new Set(finished.map((doc) => doc.userId))];
    const users = ids.length
      ? await User.find({ _id: { $in: ids } })
          .select("name handle publicProfile anonymousBoards")
          .lean()
      : [];
    const byId = new Map(users.map((user) => [String(user._id), user]));

    const result: Record<string, Finisher[]> = {};
    for (const doc of finished) {
      const user = byId.get(doc.userId);
      const anonymous = !user || Boolean(user.anonymousBoards);
      const name = anonymous ? "Anonymous" : boardName(user.name || "Member");
      const href = !anonymous && user.publicProfile && user.handle ? `/u/${user.handle}` : "";
      (result[doc.challengeId] ??= []).push({ name, href });
    }
    return result;
  }, {});
}

/** How many weekly challenges the person has finished, all time. */
export async function countFinishedChallenges(userId: string): Promise<number> {
  return safeDb(async () => {
    const docs = await ChallengeEntry.find({ userId })
      .select("challengeId week days")
      .lean();
    let finished = 0;
    for (const doc of docs) {
      const goal = getChallenge(doc.challengeId)?.goal;
      if (goal !== undefined && isChallengeDone(doc.week, doc.days ?? [], goal)) finished += 1;
    }
    return finished;
  }, 0);
}
