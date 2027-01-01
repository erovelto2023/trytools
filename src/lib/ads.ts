import { safeDb } from "./mongodb";
import { AdSettings, Advertisement, type AdSettingsDoc, type AdvertisementDoc } from "./models";
import {
  formatDateInput,
  startOfEasternDay,
  type AdDurationMonths,
  type AdPlacement,
} from "./ad-constants";
import { easternDayKey } from "./daily-date";

export const AD_SETTINGS_KEY = "advertising";

export type AdSettingsData = {
  checkoutLinks: Record<string, string>;
  fallbackCheckoutUrl: string;
  contactEmail: string;
};

export const EMPTY_AD_SETTINGS: AdSettingsData = {
  checkoutLinks: {},
  fallbackCheckoutUrl: "",
  contactEmail: "",
};

export type PublicAdvertisement = {
  id: string;
  name: string;
  title: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  placement: AdPlacement;
};

export type AdStatus = "live" | "scheduled" | "expired" | "paused";

export function adStatus(ad: Pick<AdvertisementDoc, "active" | "startDate" | "endDate">): AdStatus {
  if (!ad.active) return "paused";
  const today = easternDayKey();
  const start = formatDateInput(new Date(ad.startDate));
  const end = formatDateInput(new Date(ad.endDate));
  if (today < start) return "scheduled";
  if (today > end) return "expired";
  return "live";
}

export function normalizeAdSettings(doc?: Partial<AdSettingsDoc> | null): AdSettingsData {
  const links =
    doc?.checkoutLinks && typeof doc.checkoutLinks === "object" && !Array.isArray(doc.checkoutLinks)
      ? doc.checkoutLinks
      : {};

  return {
    checkoutLinks: Object.fromEntries(
      Object.entries(links).filter((entry): entry is [string, string] => typeof entry[1] === "string")
    ),
    fallbackCheckoutUrl: typeof doc?.fallbackCheckoutUrl === "string" ? doc.fallbackCheckoutUrl : "",
    contactEmail: typeof doc?.contactEmail === "string" ? doc.contactEmail : "",
  };
}

export async function getAdSettings(): Promise<AdSettingsData> {
  return safeDb(async () => {
    const doc = await AdSettings.findOne({ key: AD_SETTINGS_KEY }).lean();
    return normalizeAdSettings(doc);
  }, EMPTY_AD_SETTINGS);
}

export function checkoutUrlForDuration(
  settings: AdSettingsData,
  duration: number | AdDurationMonths
): string | null {
  const specific = settings.checkoutLinks[String(duration)]?.trim();
  if (specific) return specific;
  const fallback = settings.fallbackCheckoutUrl?.trim();
  return fallback || null;
}

export async function getAdvertisementById(id: string): Promise<AdvertisementDoc | null> {
  if (!/^[a-f\d]{24}$/i.test(id)) return null;
  return safeDb(async () => Advertisement.findById(id).lean(), null);
}

function toPublicAdvertisement(doc: AdvertisementDoc & { _id: unknown }): PublicAdvertisement {
  return {
    id: String(doc._id),
    name: doc.name,
    title: doc.title,
    description: doc.description ?? "",
    imageUrl: doc.imageUrl ?? "",
    ctaText: doc.ctaText ?? "Learn more",
    placement: doc.placement ?? "both",
  };
}

/** Ads that are paid, in date range, and use this placement or both placements. */
function liveFilter(placement: "floating" | "inline") {
  const today = startOfEasternDay();
  // Written out as literal values so the database filter keeps the exact
  // placement type, not a plain string array.
  const placements: ("floating" | "inline" | "both")[] =
    placement === "floating" ? ["floating", "both"] : ["inline", "both"];
  return {
    active: true,
    paid: true,
    startDate: { $lte: today },
    endDate: { $gte: today },
    placement: { $in: placements },
  };
}

async function listAdvertisements(placement: "floating" | "inline"): Promise<PublicAdvertisement[]> {
  return safeDb(async () => {
    const docs = await Advertisement.find(liveFilter(placement))
      .sort({ priority: -1, createdAt: -1 })
      .limit(6)
      .lean();
    return docs.map(toPublicAdvertisement);
  }, []);
}

export function getFloatingAdvertisements(): Promise<PublicAdvertisement[]> {
  return listAdvertisements("floating");
}

/** Live featured blog cards, in display order. Each page load shows the next one. */
export function getInlineAdvertisements(): Promise<PublicAdvertisement[]> {
  return listAdvertisements("inline");
}