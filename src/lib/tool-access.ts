import { dbConnect } from "./mongodb";
import { ToolAccess } from "./models";
import { normalizeAccessMap, type ToolAccessMap } from "./tool-permissions";

export {
  accessFor,
  defaultAccessFor,
  hasOverride,
  lowestPlanFor,
  normalizeAccessMap,
  planCanOpen,
} from "./tool-permissions";

export const TOOL_ACCESS_KEY = "tool-access";

/** Reads the override document. A database outage falls back to the coded defaults. */
export async function getToolAccessMap(): Promise<ToolAccessMap> {
  try {
    await dbConnect();
    const doc = await ToolAccess.findOne({ key: TOOL_ACCESS_KEY }).lean();
    return normalizeAccessMap(doc?.access ?? {});
  } catch (error) {
    console.error("[tool-access] read", error);
    return {};
  }
}

export async function saveToolAccessMap(map: ToolAccessMap): Promise<void> {
  await dbConnect();
  await ToolAccess.findOneAndUpdate(
    { key: TOOL_ACCESS_KEY },
    { $set: { access: map } },
    { upsert: true }
  ).exec();
}
