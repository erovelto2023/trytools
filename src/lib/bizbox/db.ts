/**
 * Database reads and writes for Business in a Box.
 * The 365-day calendars are local data files; only admin edits, settings and
 * uploaded file records live in the database. A database outage falls back to
 * the generated content.
 */
import mongoose from "mongoose";
import { dbConnect, safeDb } from "@/lib/mongodb";
import { BizBoxFile, BizBoxOverride, BizBoxSetting } from "@/lib/models";
import type { BizBoxBase } from "./calendar";
import { mergeEditable, cleanFields, type BizBoxEditable } from "./content";
import { bizBoxFileKind } from "./files";
import {
  BIZBOX_SETTINGS_KEY,
  DEFAULT_BIZBOX_SETTINGS,
  normalizeSettings,
  getBaseBySlug,
  getBaseDay,
  type BizBoxCalendarId,
  type BizBoxSettings,
} from "./release";
import type { BizBoxFileView, MergedBizBox } from "./types";

export async function getBizBoxSettings(): Promise<BizBoxSettings> {
  return safeDb(async () => {
    const doc = await BizBoxSetting.findOne({ key: BIZBOX_SETTINGS_KEY }).lean();
    return normalizeSettings(doc ?? null);
  }, { ...DEFAULT_BIZBOX_SETTINGS });
}

/** The calendar in the saved settings, unless a caller names one. */
async function resolveCalendar(calendar?: BizBoxCalendarId): Promise<BizBoxCalendarId> {
  return calendar ?? (await getBizBoxSettings()).calendar;
}

export async function saveBizBoxSettings(settings: BizBoxSettings): Promise<void> {
  await dbConnect();
  await BizBoxSetting.findOneAndUpdate(
    { key: BIZBOX_SETTINGS_KEY },
    { $set: { startDate: settings.startDate, minPlan: settings.minPlan, calendar: settings.calendar } },
    { upsert: true }
  ).exec();
}

function overrideFields(
  doc: { calendars?: unknown } | null,
  calendar: BizBoxCalendarId
): Record<string, string> {
  const all = doc?.calendars;
  if (!all || typeof all !== "object") return {};
  const fields = (all as Record<string, unknown>)[calendar];
  if (!fields || typeof fields !== "object") return {};
  return cleanFields(fields) as Record<string, string>;
}

export async function getBizBoxOverride(
  day: number,
  calendar?: BizBoxCalendarId
): Promise<Record<string, string>> {
  const active = await resolveCalendar(calendar);
  return safeDb(async () => {
    const doc = await BizBoxOverride.findOne({ day }).select("calendars").lean();
    return overrideFields(doc, active);
  }, {});
}

/** All overrides for one calendar keyed by day, for the admin list. */
export async function getBizBoxOverrides(
  calendar?: BizBoxCalendarId
): Promise<Record<number, Record<string, string>>> {
  const active = await resolveCalendar(calendar);
  return safeDb(async () => {
    const docs = await BizBoxOverride.find().select("day calendars").lean();
    const out: Record<number, Record<string, string>> = {};
    for (const doc of docs) {
      const fields = overrideFields(doc, active);
      if (Object.keys(fields).length > 0) out[doc.day] = fields;
    }
    return out;
  }, {});
}

export async function saveBizBoxOverride(
  day: number,
  fields: Partial<BizBoxEditable>,
  adminEmail: string,
  calendar?: BizBoxCalendarId
): Promise<void> {
  const active = await resolveCalendar(calendar);
  await dbConnect();
  await BizBoxOverride.findOneAndUpdate(
    { day },
    {
      $set: {
        [`calendars.${active}`]: cleanFields(fields),
        updatedBy: adminEmail.slice(0, 200),
      },
    },
    { upsert: true }
  ).exec();
}

export async function resetBizBoxOverride(day: number, calendar?: BizBoxCalendarId): Promise<void> {
  const active = await resolveCalendar(calendar);
  await dbConnect();
  await BizBoxOverride.updateOne(
    { day },
    { $unset: { [`calendars.${active}`]: "" } }
  ).exec();
  const doc = await BizBoxOverride.findOne({ day }).select("calendars").lean();
  if (!doc) return;
  const remaining = doc.calendars && typeof doc.calendars === "object"
    ? Object.keys(doc.calendars as Record<string, unknown>).filter((key) => {
        const fields = (doc.calendars as Record<string, unknown>)[key];
        return Boolean(fields && typeof fields === "object" && Object.keys(fields as object).length > 0);
      })
    : [];
  if (remaining.length === 0) await BizBoxOverride.deleteOne({ day }).exec();
}

function fileView(doc: {
  _id: unknown;
  name: string;
  mime: string;
  size: number;
  kind: string;
  section: string;
  description: string;
  createdAt?: Date | string;
}): BizBoxFileView {
  const created = doc.createdAt ? new Date(doc.createdAt) : new Date(0);
  return {
    id: String(doc._id),
    name: doc.name,
    mime: doc.mime,
    size: doc.size,
    kind: doc.kind,
    section: doc.section,
    description: doc.description,
    createdAt: Number.isNaN(created.getTime()) ? "" : created.toISOString(),
  };
}

export async function getBizBoxFiles(
  day: number,
  calendar?: BizBoxCalendarId
): Promise<BizBoxFileView[]> {
  const active = await resolveCalendar(calendar);
  return safeDb(async () => {
    const docs = await BizBoxFile.find({ day, calendar: active }).sort({ createdAt: 1 }).lean();
    return docs.map(fileView);
  }, []);
}

export async function getBizBoxFileCounts(
  calendar?: BizBoxCalendarId
): Promise<Record<number, number>> {
  const active = await resolveCalendar(calendar);
  return safeDb(async () => {
    const docs = await BizBoxFile.find({ calendar: active }).select("day").lean();
    const out: Record<number, number> = {};
    for (const doc of docs) out[doc.day] = (out[doc.day] ?? 0) + 1;
    return out;
  }, {});
}

export type StoredBizBoxFile = {
  id: string;
  day: number;
  calendar: BizBoxCalendarId;
  name: string;
  mime: string;
  size: number;
  kind: string;
  gridId: string;
};

export async function getBizBoxFile(id: string): Promise<StoredBizBoxFile | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  return safeDb(async () => {
    const doc = await BizBoxFile.findById(id).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      day: doc.day,
      calendar: doc.calendar === "plr" ? "plr" : "niche",
      name: doc.name,
      mime: doc.mime,
      size: doc.size,
      kind: doc.kind,
      gridId: doc.gridId,
    };
  }, null);
}

export async function createBizBoxFile(input: {
  day: number;
  calendar?: BizBoxCalendarId;
  name: string;
  mime: string;
  size: number;
  section: string;
  description: string;
  gridId: string;
  uploadedBy: string;
}): Promise<BizBoxFileView> {
  const active = await resolveCalendar(input.calendar);
  await dbConnect();
  const doc = await BizBoxFile.create({
    day: input.day,
    calendar: active,
    name: input.name,
    mime: input.mime || "application/octet-stream",
    size: input.size,
    kind: bizBoxFileKind(input.name, input.mime),
    section: input.section,
    description: input.description.slice(0, 400),
    gridId: input.gridId,
    uploadedBy: input.uploadedBy.slice(0, 200),
  });
  return fileView(doc.toObject());
}

async function mergeBox(base: BizBoxBase, calendar: BizBoxCalendarId): Promise<MergedBizBox> {
  const [override, files] = await Promise.all([
    getBizBoxOverride(base.day, calendar),
    getBizBoxFiles(base.day, calendar),
  ]);
  return { ...base, ...mergeEditable(base, override), files };
}

export async function getMergedBizBox(
  day: number,
  calendar?: BizBoxCalendarId
): Promise<MergedBizBox | null> {
  const active = await resolveCalendar(calendar);
  const base = getBaseDay(day, active);
  if (!base) return null;
  return mergeBox(base, active);
}

export async function getMergedBizBoxBySlug(
  slug: string,
  calendar?: BizBoxCalendarId
): Promise<MergedBizBox | null> {
  const active = await resolveCalendar(calendar);
  const base = getBaseBySlug(slug, active);
  if (!base) return null;
  return mergeBox(base, active);
}
