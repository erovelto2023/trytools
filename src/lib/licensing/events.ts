import { dbConnect } from "../mongodb.ts";
import { LicenseApiLog, LicenseEvent } from "./models.ts";

/** Writes one admin/action row to the licensing activity log. Never throws. */
export async function logLicenseEvent(input: {
  type: string;
  actor: string;
  appId?: string;
  licenseId?: string;
  message?: string;
}): Promise<void> {
  try {
    await dbConnect();
    await LicenseEvent.create({
      type: String(input.type ?? "").slice(0, 80),
      actor: String(input.actor ?? "").slice(0, 200),
      appId: String(input.appId ?? "").slice(0, 80),
      licenseId: String(input.licenseId ?? "").slice(0, 80),
      message: String(input.message ?? "").slice(0, 500),
    });
  } catch (error) {
    console.error("[licensing/event]", error);
  }
}

/** Writes one public API request to the verification log. Never throws. */
export async function logLicenseApiCall(input: {
  action: string;
  ok: boolean;
  code: string;
  status: number;
  appId?: string;
  licenseId?: string;
  deviceId?: string;
  ip?: string;
  version?: string;
}): Promise<void> {
  try {
    await dbConnect();
    await LicenseApiLog.create({
      action: String(input.action ?? "").slice(0, 20),
      ok: Boolean(input.ok),
      code: String(input.code ?? "").slice(0, 60),
      status: Number(input.status) || 0,
      appId: String(input.appId ?? "").slice(0, 80),
      licenseId: String(input.licenseId ?? "").slice(0, 80),
      deviceId: String(input.deviceId ?? "").slice(0, 128),
      ip: String(input.ip ?? "").slice(0, 80),
      version: String(input.version ?? "").slice(0, 30),
    });
  } catch (error) {
    console.error("[licensing/api-log]", error);
  }
}
