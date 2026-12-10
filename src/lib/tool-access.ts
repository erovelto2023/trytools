import { cache } from "react";
import { dbConnect } from "./mongodb";
import { ToolAccess, ToolExport } from "./models";
import { normalizeAccessMap, type ToolAccessMap } from "./tool-permissions";
import { normalizeExportMap, type ExportMap } from "./tool-exports";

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

/** Reads the saving rules. Missing tools use the default: everyone can save. */
export async function getToolExportMap(): Promise<ExportMap> {
  try {
    await dbConnect();
    const doc = await ToolExport.findOne({ key: TOOL_ACCESS_KEY }).lean();
    return normalizeExportMap(doc?.rules ?? {});
  } catch (error) {
    console.error("[tool-exports] read", error);
    return {};
  }
}

/** One database read per render, even with many tool cards on a page. */
export const getToolExportMapCached = cache(getToolExportMap);

export async function saveToolExportMap(map: ExportMap): Promise<void> {
  await dbConnect();
  await ToolExport.findOneAndUpdate(
    { key: TOOL_ACCESS_KEY },
    { $set: { rules: map } },
    { upsert: true }
  ).exec();
}
