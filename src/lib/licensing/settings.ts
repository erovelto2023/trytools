import { dbConnect } from "../mongodb.ts";
import { LicenseSettings } from "./models.ts";
import { offlineGraceDays as envGraceDays } from "./offline-token.ts";

export const DEFAULT_LICENSE_SETTINGS = {
  offlineGraceDays: 7,
  checkIntervalHours: 24,
  defaultTrialDays: 14,
};

export const LICENSE_SETTING_BOUNDS = {
  offlineGraceDays: { min: 1, max: 30 },
  checkIntervalHours: { min: 1, max: 168 },
  defaultTrialDays: { min: 1, max: 365 },
} as const;

export type LicenseSettingsValues = {
  offlineGraceDays: number;
  checkIntervalHours: number;
  defaultTrialDays: number;
};

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

/** Reads the licensing settings. Missing values use safe defaults. */
export async function getLicenseSettings(): Promise<LicenseSettingsValues> {
  const fallback: LicenseSettingsValues = {
    ...DEFAULT_LICENSE_SETTINGS,
    offlineGraceDays: envGraceDays(process.env.LICENSE_OFFLINE_GRACE_DAYS),
  };
  try {
    await dbConnect();
    const doc = await LicenseSettings.findOne({ key: "default" }).lean();
    if (!doc) return fallback;
    return {
      offlineGraceDays: clamp(
        doc.offlineGraceDays,
        LICENSE_SETTING_BOUNDS.offlineGraceDays.min,
        LICENSE_SETTING_BOUNDS.offlineGraceDays.max,
        fallback.offlineGraceDays
      ),
      checkIntervalHours: clamp(
        doc.checkIntervalHours,
        LICENSE_SETTING_BOUNDS.checkIntervalHours.min,
        LICENSE_SETTING_BOUNDS.checkIntervalHours.max,
        fallback.checkIntervalHours
      ),
      defaultTrialDays: clamp(
        doc.defaultTrialDays,
        LICENSE_SETTING_BOUNDS.defaultTrialDays.min,
        LICENSE_SETTING_BOUNDS.defaultTrialDays.max,
        fallback.defaultTrialDays
      ),
    };
  } catch (error) {
    console.error("[licensing/settings read]", error);
    return fallback;
  }
}

export async function saveLicenseSettings(values: LicenseSettingsValues): Promise<void> {
  await dbConnect();
  await LicenseSettings.findOneAndUpdate(
    { key: "default" },
    { $set: { ...values, key: "default" } },
    { upsert: true }
  ).exec();
}
