import { dbConnect } from "@/lib/mongodb";
import { NeonShiftBoard, NeonShiftSetting } from "@/lib/models";
import { checkBoard, sanitizeBoard, slugifyBoardName, type BoardCheck, type CustomBoard } from "./engine";

export const NEON_SETTING_KEY = "neonshift-default";

export type AdminBoard = CustomBoard & {
  published: boolean;
  updatedAt: string;
};

export type AdminLibrary = { background: string; boards: AdminBoard[] };
export type PublicLibrary = { background: string; boards: CustomBoard[] };

function toBoard(doc: {
  slug: string;
  name: string;
  walls: string;
  start: { x: number; y: number };
  terminal: { x: number; y: number };
  powerCores: { x: number; y: number }[];
  boss: boolean;
  background: string;
  note: string;
}): CustomBoard | null {
  return sanitizeBoard({
    slug: doc.slug,
    name: doc.name,
    walls: doc.walls,
    start: doc.start,
    terminal: doc.terminal,
    powerCores: doc.powerCores,
    boss: doc.boss,
    background: doc.background,
    note: doc.note,
  });
}

export async function getNeonBackground(): Promise<string> {
  try {
    await dbConnect();
    const doc = await NeonShiftSetting.findOne({ key: NEON_SETTING_KEY }).select("background").lean();
    return typeof doc?.background === "string" ? doc.background : "";
  } catch (error) {
    console.error("[neonshift] background read", error);
    return "";
  }
}

export async function getPublicNeonLibrary(): Promise<PublicLibrary> {
  try {
    await dbConnect();
    const [docs, setting] = await Promise.all([
      NeonShiftBoard.find({ published: true }).sort({ updatedAt: -1 }).lean(),
      NeonShiftSetting.findOne({ key: NEON_SETTING_KEY }).select("background").lean(),
    ]);
    const boards: CustomBoard[] = [];
    for (const doc of docs) {
      const board = toBoard(doc);
      if (board) boards.push(board);
    }
    return {
      background: typeof setting?.background === "string" ? setting.background : "",
      boards,
    };
  } catch (error) {
    console.error("[neonshift] public read", error);
    return { background: "", boards: [] };
  }
}

export async function getAdminNeonLibrary(): Promise<AdminLibrary> {
  await dbConnect();
  const [docs, setting] = await Promise.all([
    NeonShiftBoard.find().sort({ updatedAt: -1 }).lean(),
    NeonShiftSetting.findOne({ key: NEON_SETTING_KEY }).select("background").lean(),
  ]);
  const boards: AdminBoard[] = [];
  for (const doc of docs) {
    const board = toBoard(doc);
    if (!board) continue;
    boards.push({
      ...board,
      published: Boolean(doc.published),
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : "",
    });
  }
  return {
    background: typeof setting?.background === "string" ? setting.background : "",
    boards,
  };
}

export async function saveNeonSetting(backgroundRaw: unknown): Promise<string> {
  const background = typeof backgroundRaw === "string" ? backgroundRaw.trim().slice(0, 600) : "";
  await dbConnect();
  await NeonShiftSetting.findOneAndUpdate(
    { key: NEON_SETTING_KEY },
    { $set: { background } },
    { upsert: true }
  ).exec();
  return background;
}

export async function saveNeonBoard(
  raw: unknown,
  options: { originalSlug?: string | null } = {}
): Promise<{ board: AdminBoard } | { error: string; check?: BoardCheck }> {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const name = String(input.name ?? "").trim();
  if (!name) return { error: "Give the board a name." };
  const requestedSlug = String(input.slug ?? "").trim().toLowerCase();
  let slug = /^[a-z0-9-]{1,60}$/.test(requestedSlug) ? requestedSlug : slugifyBoardName(name);
  const originalSlug = options.originalSlug ? String(options.originalSlug).toLowerCase() : "";

  const board = sanitizeBoard({
    ...input,
    slug,
    name,
  });
  if (!board) return { error: "The board grid is damaged. Draw it again and save." };
  const check = checkBoard(board);
  if (!check.ok) {
    return { error: check.errors[0] ?? "The board is not ready to play yet.", check };
  }

  await dbConnect();
  if (!originalSlug) {
    // New board: add a number when the slug is already taken.
    let candidate = slug;
    for (let i = 2; i <= 60; i++) {
      const taken = await NeonShiftBoard.exists({ slug: candidate });
      if (!taken) break;
      candidate = `${slug.slice(0, 56)}-${i}`;
    }
    slug = candidate;
  }
  if (originalSlug && originalSlug !== slug) {
    await NeonShiftBoard.deleteOne({ slug: originalSlug }).exec();
  }
  const published = input.published === undefined ? true : Boolean(input.published);
  const doc = await NeonShiftBoard.findOneAndUpdate(
    { slug },
    {
      $set: {
        slug,
        name: board.name,
        walls: board.walls,
        start: board.start,
        terminal: board.terminal,
        powerCores: board.powerCores,
        boss: board.boss,
        background: board.background,
        note: board.note,
        published,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  if (!doc) return { error: "The board could not be saved." };
  const saved = toBoard(doc);
  if (!saved) return { error: "The saved board could not be read." };
  return {
    board: {
      ...saved,
      published: Boolean(doc.published),
      updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : "",
    },
  };
}

export async function deleteNeonBoard(slugRaw: string): Promise<boolean> {
  const slug = String(slugRaw ?? "").trim().toLowerCase();
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return false;
  await dbConnect();
  const result = await NeonShiftBoard.deleteOne({ slug }).exec();
  return result.deletedCount > 0;
}
