import { cleanKeyPrefix, isValidKeyPrefix, suggestKeyPrefix } from "./keys.ts";

export const LICENSE_LIMITS = {
  appName: 80,
  appDescription: 300,
  version: 30,
  keyPrefixMin: 2,
  keyPrefixMax: 8,
  maxDevices: 50,
  quantity: 100,
  maxAppsPerUser: 50,
  maxLicensesPerApp: 1000,
  plan: 40,
  customerName: 100,
  customerEmail: 200,
  notes: 500,
  deviceId: 128,
  deviceName: 80,
  versionLimit: 30,
  maxFeatures: 50,
  featureKey: 40,
  featureName: 60,
  featureDescription: 160,
} as const;

export type LicenseStatusStored = "active" | "revoked" | "suspended";
export type LicenseState = "active" | "revoked" | "suspended" | "expired";
export type LicenseSource = "manual" | "purchase" | "admin" | "free" | "trial";

export type LicenseFeatureDef = {
  key: string;
  name: string;
  description: string;
};

export type LicenseSubscriptionData = {
  status: "active" | "canceled" | "past_due";
  interval: "month" | "year";
  priceCents: number;
  currency: string;
  renewsAt: Date | null;
};

export type LicenseActivationData = {
  deviceId: string;
  deviceName: string;
  activatedAt: Date;
  lastSeenAt: Date;
};

type LicenseCheckable = {
  status: LicenseStatusStored;
  expiresAt: Date | null;
  maxDevices: number;
  activations: LicenseActivationData[];
};

type LicenseFailureCode =
  | "license_revoked"
  | "license_suspended"
  | "license_expired"
  | "version_not_allowed"
  | "seat_limit_reached"
  | "device_not_activated"
  | "invalid_request";

export type LicenseActionFailure = {
  ok: false;
  code: LicenseFailureCode;
  message: string;
  activationsUsed?: number;
  activationsLimit?: number;
};

type ParseResult<T> = { ok: true; value: T } | { ok: false; message: string };

type AppFields = {
  name: string;
  description: string;
  version: string;
  keyPrefix: string;
  defaultMaxDevices: number;
};

type AppPatchFields = Partial<AppFields> & { features?: LicenseFeatureDef[] };

type LicenseBatchFields = {
  quantity: number;
  plan: string;
  customerName: string;
  customerEmail: string;
  expiresAt: Date | null;
  maxDevices: number | null;
  notes: string;
  versionLimit: string;
};

export type LicensePatchFields = {
  plan?: string;
  customerName?: string;
  customerEmail?: string;
  expiresAt?: Date | null;
  maxDevices?: number;
  notes?: string;
  status?: LicenseStatusStored;
  versionLimit?: string;
  features?: string[];
  subscription?: LicenseSubscriptionData | null;
  convertTrial?: boolean;
};

function hasOwn(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function cleanLine(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function cleanText(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
}

function cleanAppName(value: unknown): string {
  return cleanLine(value, LICENSE_LIMITS.appName);
}

function cleanAppDescription(value: unknown): string {
  return cleanText(value, LICENSE_LIMITS.appDescription);
}

export function cleanVersion(value: unknown): string {
  return cleanLine(value, LICENSE_LIMITS.version);
}

function isVersionString(value: string): boolean {
  return /^\d+(\.\d+){0,3}$/.test(value);
}

function cleanPlan(value: unknown): string {
  return cleanLine(value, LICENSE_LIMITS.plan) || "Standard";
}

function cleanCustomerName(value: unknown): string {
  return cleanLine(value, LICENSE_LIMITS.customerName);
}

export function cleanCustomerEmail(value: unknown): string {
  return cleanLine(value, LICENSE_LIMITS.customerEmail).toLowerCase();
}

function cleanNotes(value: unknown): string {
  return cleanText(value, LICENSE_LIMITS.notes);
}

export function cleanDeviceId(value: unknown): string {
  return cleanText(value, LICENSE_LIMITS.deviceId);
}

export function cleanDeviceName(value: unknown): string {
  return cleanLine(value, LICENSE_LIMITS.deviceName);
}

export function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function parseBoundedInt(value: unknown, min: number, max: number): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) && value >= min && value <= max ? value : null;
  }
  if (typeof value === "string") {
    const text = value.trim();
    if (!/^\d+$/.test(text)) return null;
    const number = Number(text);
    return Number.isSafeInteger(number) && number >= min && number <= max ? number : null;
  }
  return null;
}

/** A date-only value means the license is valid through the end of that day in UTC. */
export function parseExpiryDate(
  value: unknown
): { ok: true; date: Date | null } | { ok: false; message: string } {
  if (value === null || value === undefined || value === "") {
    return { ok: true, date: null };
  }
  if (typeof value !== "string") {
    return { ok: false, message: "Enter the expiry as a date." };
  }

  const text = value.trim();
  if (!text) return { ok: true, date: null };

  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    const date = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return { ok: false, message: "Enter a real date for the expiry." };
    }
    return { ok: true, date };
  }

  const date = new Date(text);
  if (Number.isNaN(date.getTime())) {
    return { ok: false, message: "Enter a real date for the expiry." };
  }
  return { ok: true, date };
}

export function formatDateOnly(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function licenseState(
  license: Pick<LicenseCheckable, "status" | "expiresAt">,
  now: Date = new Date()
): LicenseState {
  if (license.status === "revoked") return "revoked";
  if (license.status === "suspended") return "suspended";
  if (license.expiresAt && new Date(license.expiresAt).getTime() <= now.getTime()) {
    return "expired";
  }
  return "active";
}

export function licenseFailure(
  license: LicenseCheckable,
  now: Date = new Date()
): LicenseActionFailure | null {
  const state = licenseState(license, now);
  if (state === "revoked") {
    return { ok: false, code: "license_revoked", message: "This license key was revoked." };
  }
  if (state === "suspended") {
    return { ok: false, code: "license_suspended", message: "This license key is suspended." };
  }
  if (state === "expired") {
    return {
      ok: false,
      code: "license_expired",
      message: `This license key expired on ${formatDateOnly(license.expiresAt)}.`,
    };
  }
  return null;
}

/** Compares two dot-separated version strings. Missing parts count as zero. */
export function compareVersions(a: string, b: string): number {
  const parts = (value: string) =>
    String(value ?? "")
      .replace(/^v/i, "")
      .split(/[^0-9]+/)
      .filter(Boolean)
      .map((part) => Number.parseInt(part, 10) || 0);
  const left = parts(a);
  const right = parts(b);
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    const diff = (left[index] ?? 0) - (right[index] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/** True when the client version is not newer than the license version limit. */
export function versionAllowed(
  versionLimit: string | null | undefined,
  clientVersion: string | null | undefined
): boolean {
  const limit = String(versionLimit ?? "").trim();
  const version = String(clientVersion ?? "").trim();
  if (!limit || !version) return true;
  return compareVersions(version, limit) <= 0;
}

type ActivationOutcome =
  | {
      ok: true;
      activations: LicenseActivationData[];
      activation: LicenseActivationData;
      reused: boolean;
    }
  | LicenseActionFailure;

export function activateDevice(
  license: LicenseCheckable,
  input: { deviceId: string; deviceName?: string },
  now: Date = new Date()
): ActivationOutcome {
  const deviceId = cleanDeviceId(input.deviceId);
  if (!deviceId) {
    return { ok: false, code: "invalid_request", message: "A deviceId is required." };
  }

  const blocked = licenseFailure(license, now);
  if (blocked) return blocked;

  const deviceName = cleanDeviceName(input.deviceName);
  const current = Array.isArray(license.activations) ? license.activations : [];
  const existingIndex = current.findIndex((item) => item.deviceId === deviceId);

  if (existingIndex >= 0) {
    const existing = current[existingIndex];
    const activation: LicenseActivationData = {
      ...existing,
      deviceName: deviceName || existing.deviceName,
      lastSeenAt: now,
    };
    const activations = current.map((item, index) =>
      index === existingIndex ? activation : item
    );
    return { ok: true, activations, activation, reused: true };
  }

  if (current.length >= license.maxDevices) {
    return {
      ok: false,
      code: "seat_limit_reached",
      message: `This license already uses all ${license.maxDevices} ${
        license.maxDevices === 1 ? "device" : "devices"
      }. Remove a device first.`,
      activationsUsed: current.length,
      activationsLimit: license.maxDevices,
    };
  }

  const activation: LicenseActivationData = {
    deviceId,
    deviceName,
    activatedAt: now,
    lastSeenAt: now,
  };
  return { ok: true, activations: [...current, activation], activation, reused: false };
}

type ValidationOutcome =
  | {
      ok: true;
      activations: LicenseActivationData[];
      activation: LicenseActivationData;
    }
  | LicenseActionFailure;

export function validateDevice(
  license: LicenseCheckable,
  deviceIdInput: string,
  now: Date = new Date()
): ValidationOutcome {
  const blocked = licenseFailure(license, now);
  if (blocked) return blocked;

  const deviceId = cleanDeviceId(deviceIdInput);
  if (!deviceId) {
    return { ok: false, code: "invalid_request", message: "A deviceId is required." };
  }

  const current = Array.isArray(license.activations) ? license.activations : [];
  const index = current.findIndex((item) => item.deviceId === deviceId);
  if (index < 0) {
    return {
      ok: false,
      code: "device_not_activated",
      message: "This device is not active for this license. Call activate first.",
    };
  }

  const activation: LicenseActivationData = { ...current[index], lastSeenAt: now };
  const activations = current.map((item, currentIndex) =>
    currentIndex === index ? activation : item
  );
  return { ok: true, activations, activation };
}

export function deactivateDevice(
  license: Pick<LicenseCheckable, "activations">,
  deviceIdInput: string
): { activations: LicenseActivationData[]; removed: boolean } {
  const deviceId = cleanDeviceId(deviceIdInput);
  const current = Array.isArray(license.activations) ? license.activations : [];
  const activations = current.filter((item) => item.deviceId !== deviceId);
  return { activations, removed: activations.length !== current.length };
}

type TransferOutcome =
  | {
      ok: true;
      activations: LicenseActivationData[];
      activation: LicenseActivationData;
      reused: boolean;
      removedDeviceId: string;
    }
  | LicenseActionFailure;

/** Moves one active seat from fromDeviceId to toDeviceId without using a new seat. */
export function transferDevice(
  license: LicenseCheckable,
  input: { fromDeviceId: string; toDeviceId: string; deviceName?: string },
  now: Date = new Date()
): TransferOutcome {
  const blocked = licenseFailure(license, now);
  if (blocked) return blocked;

  const fromDeviceId = cleanDeviceId(input.fromDeviceId);
  const toDeviceId = cleanDeviceId(input.toDeviceId);
  if (!fromDeviceId || !toDeviceId) {
    return { ok: false, code: "invalid_request", message: "Send both the old deviceId and the new deviceId." };
  }
  if (fromDeviceId === toDeviceId) {
    return { ok: false, code: "invalid_request", message: "The old device and the new device must be different." };
  }

  const current = Array.isArray(license.activations) ? license.activations : [];
  const fromIndex = current.findIndex((item) => item.deviceId === fromDeviceId);
  if (fromIndex < 0) {
    return {
      ok: false,
      code: "device_not_activated",
      message: "This device is not active for this license.",
    };
  }

  const deviceName = cleanDeviceName(input.deviceName);
  const existingTo = current.find((item) => item.deviceId === toDeviceId);
  if (existingTo) {
    const activation: LicenseActivationData = {
      ...existingTo,
      deviceName: deviceName || existingTo.deviceName,
      lastSeenAt: now,
    };
    const activations = current
      .filter((item) => item.deviceId !== fromDeviceId)
      .map((item) => (item.deviceId === toDeviceId ? activation : item));
    return { ok: true, activations, activation, reused: true, removedDeviceId: fromDeviceId };
  }

  const activation: LicenseActivationData = {
    deviceId: toDeviceId,
    deviceName,
    activatedAt: now,
    lastSeenAt: now,
  };
  const activations = current.map((item, index) => (index === fromIndex ? activation : item));
  return { ok: true, activations, activation, reused: false, removedDeviceId: fromDeviceId };
}

export function parseAppCreate(body: Record<string, unknown>): ParseResult<AppFields> {
  const name = cleanAppName(body.name);
  if (!name) return { ok: false, message: "Enter an app name." };

  const rawDevices = body.defaultMaxDevices;
  let defaultMaxDevices = 1;
  if (rawDevices !== undefined && rawDevices !== null && String(rawDevices).trim() !== "") {
    const parsed = parseBoundedInt(rawDevices, 1, LICENSE_LIMITS.maxDevices);
    if (parsed === null) {
      return {
        ok: false,
        message: `The default device limit must be a whole number from 1 to ${LICENSE_LIMITS.maxDevices}.`,
      };
    }
    defaultMaxDevices = parsed;
  }

  let keyPrefix = suggestKeyPrefix(name);
  if (body.keyPrefix !== undefined && body.keyPrefix !== null && String(body.keyPrefix).trim() !== "") {
    keyPrefix = cleanKeyPrefix(body.keyPrefix);
    if (!isValidKeyPrefix(keyPrefix)) {
      return { ok: false, message: "The key prefix must be 2 to 8 letters or numbers." };
    }
  }

  return {
    ok: true,
    value: {
      name,
      description: cleanAppDescription(body.description),
      version: cleanVersion(body.version) || "1.0.0",
      keyPrefix,
      defaultMaxDevices,
    },
  };
}

export function parseAppPatch(body: Record<string, unknown>): ParseResult<AppPatchFields> {
  const patch: AppPatchFields = {};

  if (hasOwn(body, "name")) {
    const name = cleanAppName(body.name);
    if (!name) return { ok: false, message: "Enter an app name." };
    patch.name = name;
  }
  if (hasOwn(body, "description")) {
    patch.description = cleanAppDescription(body.description);
  }
  if (hasOwn(body, "version")) {
    const version = cleanVersion(body.version);
    if (!version) return { ok: false, message: "Enter a version, such as 1.0.0." };
    patch.version = version;
  }
  if (hasOwn(body, "defaultMaxDevices")) {
    const parsed = parseBoundedInt(body.defaultMaxDevices, 1, LICENSE_LIMITS.maxDevices);
    if (parsed === null) {
      return {
        ok: false,
        message: `The default device limit must be a whole number from 1 to ${LICENSE_LIMITS.maxDevices}.`,
      };
    }
    patch.defaultMaxDevices = parsed;
  }
  if (hasOwn(body, "keyPrefix")) {
    const prefix = cleanKeyPrefix(body.keyPrefix);
    if (!isValidKeyPrefix(prefix)) {
      return { ok: false, message: "The key prefix must be 2 to 8 letters or numbers." };
    }
    patch.keyPrefix = prefix;
  }
  if (hasOwn(body, "features")) {
    const features = parseAppFeatureCatalog(body.features);
    if (!features.ok) return { ok: false, message: features.message };
    patch.features = features.value;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, message: "Send at least one field to update." };
  }
  return { ok: true, value: patch };
}

export function parseLicenseBatch(body: Record<string, unknown>): ParseResult<LicenseBatchFields> {
  let quantity = 1;
  const rawQuantity = body.quantity;
  if (
    rawQuantity !== undefined &&
    rawQuantity !== null &&
    String(rawQuantity).trim() !== ""
  ) {
    const parsed = parseBoundedInt(rawQuantity, 1, LICENSE_LIMITS.quantity);
    if (parsed === null) {
      return {
        ok: false,
        message: `Choose a whole number of keys from 1 to ${LICENSE_LIMITS.quantity}.`,
      };
    }
    quantity = parsed;
  }

  let maxDevices: number | null = null;
  const rawLimit = body.maxDevices;
  if (rawLimit !== undefined && rawLimit !== null && String(rawLimit).trim() !== "") {
    const parsed = parseBoundedInt(rawLimit, 1, LICENSE_LIMITS.maxDevices);
    if (parsed === null) {
      return {
        ok: false,
        message: `The device limit must be a whole number from 1 to ${LICENSE_LIMITS.maxDevices}, or empty to use the app default.`,
      };
    }
    maxDevices = parsed;
  }

  const customerEmail = cleanCustomerEmail(body.customerEmail);
  if (customerEmail && !isValidEmailAddress(customerEmail)) {
    return { ok: false, message: "Enter a valid customer email address, or leave it empty." };
  }

  const expiry = parseExpiryDate(body.expiresAt);
  if (!expiry.ok) return { ok: false, message: expiry.message };

  const versionLimit = cleanVersion(body.versionLimit);
  if (versionLimit && !isVersionString(versionLimit)) {
    return {
      ok: false,
      message: "Enter the max version as numbers and dots, such as 2.1.0, or leave it empty.",
    };
  }

  return {
    ok: true,
    value: {
      quantity,
      plan: cleanPlan(body.plan),
      customerName: cleanCustomerName(body.customerName),
      customerEmail,
      expiresAt: expiry.date,
      maxDevices,
      notes: cleanNotes(body.notes),
      versionLimit,
    },
  };
}

export function parseLicensePatch(body: Record<string, unknown>): ParseResult<LicensePatchFields> {
  const patch: LicensePatchFields = {};

  if (hasOwn(body, "plan")) patch.plan = cleanPlan(body.plan);
  if (hasOwn(body, "customerName")) patch.customerName = cleanCustomerName(body.customerName);
  if (hasOwn(body, "customerEmail")) {
    const email = cleanCustomerEmail(body.customerEmail);
    if (email && !isValidEmailAddress(email)) {
      return { ok: false, message: "Enter a valid customer email address, or leave it empty." };
    }
    patch.customerEmail = email;
  }
  if (hasOwn(body, "expiresAt")) {
    const expiry = parseExpiryDate(body.expiresAt);
    if (!expiry.ok) return { ok: false, message: expiry.message };
    patch.expiresAt = expiry.date;
  }
  if (hasOwn(body, "maxDevices")) {
    const parsed = parseBoundedInt(body.maxDevices, 1, LICENSE_LIMITS.maxDevices);
    if (parsed === null) {
      return {
        ok: false,
        message: `The device limit must be a whole number from 1 to ${LICENSE_LIMITS.maxDevices}.`,
      };
    }
    patch.maxDevices = parsed;
  }
  if (hasOwn(body, "notes")) patch.notes = cleanNotes(body.notes);
  if (hasOwn(body, "status")) {
    if (body.status === "active" || body.status === "revoked" || body.status === "suspended") {
      patch.status = body.status;
    } else {
      return { ok: false, message: "Status must be active, revoked or suspended." };
    }
  }
  if (hasOwn(body, "versionLimit")) {
    const versionLimit = cleanVersion(body.versionLimit);
    if (versionLimit && !isVersionString(versionLimit)) {
      return {
        ok: false,
        message: "Enter the max version as numbers and dots, such as 2.1.0, or leave it empty.",
      };
    }
    patch.versionLimit = versionLimit;
  }
  if (hasOwn(body, "features")) {
    const features = parseFeaturesList(body.features);
    if (!features.ok) return { ok: false, message: features.message };
    patch.features = features.value;
  }
  if (hasOwn(body, "subscription")) {
    const subscription = parseSubscription(body.subscription);
    if (!subscription.ok) return { ok: false, message: subscription.message };
    patch.subscription = subscription.value;
  }
  if (hasOwn(body, "convertTrial")) {
    if (body.convertTrial !== true) {
      return { ok: false, message: "Send convertTrial as true to convert a trial." };
    }
    patch.convertTrial = true;
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, message: "Send at least one field to update." };
  }
  return { ok: true, value: patch };
}

/** Cleans a list of feature keys sent as an array or a comma-separated string. */
export function parseFeaturesList(value: unknown): ParseResult<string[]> {
  let items: unknown[];
  if (Array.isArray(value)) items = value;
  else if (typeof value === "string") items = value.split(",");
  else return { ok: false, message: "Send features as a list of feature keys." };

  const out: string[] = [];
  for (const item of items) {
    const key = String(item ?? "").trim().toLowerCase();
    if (!key) continue;
    if (!/^[a-z0-9][a-z0-9_.-]{0,39}$/.test(key)) {
      return {
        ok: false,
        message: "Feature keys must be lowercase letters, numbers, dots, dashes or underscores.",
      };
    }
    if (!out.includes(key)) out.push(key);
  }
  if (out.length > LICENSE_LIMITS.maxFeatures) {
    return { ok: false, message: `A license can have up to ${LICENSE_LIMITS.maxFeatures} features.` };
  }
  return { ok: true, value: out };
}

/** Validates the feature catalog for one app. */
export function parseAppFeatureCatalog(value: unknown): ParseResult<LicenseFeatureDef[]> {
  if (!Array.isArray(value)) {
    return { ok: false, message: "Send features as an array." };
  }
  if (value.length > LICENSE_LIMITS.maxFeatures) {
    return { ok: false, message: `An app can have up to ${LICENSE_LIMITS.maxFeatures} features.` };
  }

  const features: LicenseFeatureDef[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { ok: false, message: "Each feature needs a key and a name." };
    }
    const body = item as Record<string, unknown>;
    const key = cleanLine(body.key, LICENSE_LIMITS.featureKey).toLowerCase();
    if (!key || !/^[a-z0-9][a-z0-9_.-]{0,39}$/.test(key)) {
      return {
        ok: false,
        message: "Feature keys must be lowercase letters, numbers, dots, dashes or underscores.",
      };
    }
    if (seen.has(key)) {
      return { ok: false, message: `The feature key “${key}” is used more than once.` };
    }
    seen.add(key);
    const name = cleanLine(body.name, LICENSE_LIMITS.featureName) || key;
    features.push({
      key,
      name,
      description: cleanText(body.description, LICENSE_LIMITS.featureDescription),
    });
  }
  return { ok: true, value: features };
}

export function parseSubscription(
  value: unknown
): { ok: true; value: LicenseSubscriptionData | null } | { ok: false; message: string } {
  if (value === null) return { ok: true, value: null };
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, message: "Send the subscription as an object, or null to clear it." };
  }
  const body = value as Record<string, unknown>;
  const status = body.status === undefined ? "active" : body.status;
  if (status !== "active" && status !== "canceled" && status !== "past_due") {
    return { ok: false, message: "Subscription status must be active, canceled or past_due." };
  }
  const interval = body.interval === undefined ? "month" : body.interval;
  if (interval !== "month" && interval !== "year") {
    return { ok: false, message: "Subscription interval must be month or year." };
  }
  const priceCents = parseBoundedInt(body.priceCents ?? 0, 0, 100_000_000);
  if (priceCents === null) {
    return { ok: false, message: "Enter the subscription price in cents as a whole number." };
  }
  const rawCurrency = cleanLine(body.currency ?? "USD", 3).toUpperCase();
  if (rawCurrency && !/^[A-Z]{3}$/.test(rawCurrency)) {
    return { ok: false, message: "Use a three-letter currency code, such as USD." };
  }
  const currency = /^[A-Z]{3}$/.test(rawCurrency) ? rawCurrency : "USD";
  const renews = parseExpiryDate(body.renewsAt);
  if (!renews.ok) return { ok: false, message: renews.message };
  return {
    ok: true,
    value: { status, interval, priceCents, currency, renewsAt: renews.date },
  };
}
