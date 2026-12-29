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
} as const;

export type LicenseStatusStored = "active" | "revoked";
export type LicenseState = "active" | "revoked" | "expired";
export type LicenseSource = "manual" | "purchase" | "admin" | "free";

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
  | "license_expired"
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

type AppPatchFields = Partial<AppFields>;

type LicenseBatchFields = {
  quantity: number;
  plan: string;
  customerName: string;
  customerEmail: string;
  expiresAt: Date | null;
  maxDevices: number | null;
  notes: string;
};

export type LicensePatchFields = {
  plan?: string;
  customerName?: string;
  customerEmail?: string;
  expiresAt?: Date | null;
  maxDevices?: number;
  notes?: string;
  status?: LicenseStatusStored;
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

function cleanVersion(value: unknown): string {
  return cleanLine(value, LICENSE_LIMITS.version);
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
  if (state === "expired") {
    return {
      ok: false,
      code: "license_expired",
      message: `This license key expired on ${formatDateOnly(license.expiresAt)}.`,
    };
  }
  return null;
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
    if (body.status === "active" || body.status === "revoked") {
      patch.status = body.status;
    } else {
      return { ok: false, message: "Status must be active or revoked." };
    }
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false, message: "Send at least one field to update." };
  }
  return { ok: true, value: patch };
}
