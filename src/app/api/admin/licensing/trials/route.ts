import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import {
  LICENSE_LIMITS,
  cleanCustomerEmail,
  isValidEmailAddress,
  parseBoundedInt,
} from "@/lib/licensing/rules";
import { insertLicenseKeys, licenseView, readJsonBody } from "@/lib/licensing/server";
import { getLicenseSettings } from "@/lib/licensing/settings";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import { sendLicenseDeliveryEmail } from "@/lib/licensing/email";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const DAY_MS = 24 * 60 * 60 * 1000;
const VERSION_PATTERN = /^\d+(\.\d+){0,3}$/;

/** Starts a trial license for a customer and sends the trial email. */
export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the trial details as JSON." }, { status: 400 });
    }

    const appId = typeof body.appId === "string" ? body.appId.trim() : "";
    if (!isValidObjectId(appId)) {
      return NextResponse.json({ error: "Choose an app for the trial." }, { status: 400 });
    }

    const customerEmail = cleanCustomerEmail(body.customerEmail);
    if (!customerEmail || !isValidEmailAddress(customerEmail)) {
      return NextResponse.json(
        { error: "Enter a valid customer email address for the trial." },
        { status: 400 }
      );
    }

    const customerName =
      typeof body.customerName === "string" ? body.customerName.replace(/\s+/g, " ").trim().slice(0, LICENSE_LIMITS.customerName) : "";

    await dbConnect();
    const settings = await getLicenseSettings();

    const rawDays =
      body.days === undefined || body.days === null || String(body.days).trim() === ""
        ? settings.defaultTrialDays
        : body.days;
    const days = parseBoundedInt(rawDays, 1, 365);
    if (days === null) {
      return NextResponse.json(
        { error: "Trial days must be a whole number from 1 to 365." },
        { status: 400 }
      );
    }

    const app = await LicenseApp.findById(appId).lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    let maxDevices = app.defaultMaxDevices || 1;
    if (body.maxDevices !== undefined && body.maxDevices !== null && String(body.maxDevices).trim() !== "") {
      const parsed = parseBoundedInt(body.maxDevices, 1, LICENSE_LIMITS.maxDevices);
      if (parsed === null) {
        return NextResponse.json(
          { error: `The device limit must be a whole number from 1 to ${LICENSE_LIMITS.maxDevices}.` },
          { status: 400 }
        );
      }
      maxDevices = parsed;
    }

    const plan =
      (typeof body.plan === "string" ? body.plan.trim().slice(0, LICENSE_LIMITS.plan) : "") || "Standard";

    const versionLimit =
      typeof body.versionLimit === "string" ? body.versionLimit.trim().slice(0, LICENSE_LIMITS.versionLimit) : "";
    if (versionLimit && !VERSION_PATTERN.test(versionLimit)) {
      return NextResponse.json(
        { error: "Enter the max version as numbers and dots, such as 2.1.0, or leave it empty." },
        { status: 400 }
      );
    }

    const existing = await License.countDocuments({ appId });
    if (existing + 1 > LICENSE_LIMITS.maxLicensesPerApp) {
      return NextResponse.json(
        {
          error: `An app can hold up to ${LICENSE_LIMITS.maxLicensesPerApp} license keys. It has ${existing}.`,
        },
        { status: 400 }
      );
    }

    const expiresAt = new Date(Date.now() + days * DAY_MS);
    const created = await insertLicenseKeys(app.keyPrefix, 1, {
      userId: String(app.userId || admin.id),
      appId,
      source: "trial",
      isTrial: true,
      plan,
      customerName,
      customerEmail,
      maxDevices,
      expiresAt,
      notes: `Trial · ${days} days`,
      versionLimit,
    });
    if (!created || !created[0]) {
      return NextResponse.json(
        { error: "Could not make a unique license key. Try again." },
        { status: 500 }
      );
    }

    const view = { ...licenseView(created[0]), appName: app.name };

    void dispatchLicenseWebhooks("license.trial_started", {
      licenseId: view.id,
      appId,
      productId: app.productId ?? "",
      appName: app.name,
      licenseKey: view.key,
      plan: view.plan,
      customerName: view.customerName,
      customerEmail: view.customerEmail,
      status: view.status,
      isTrial: true,
      expiresAt: view.expiresAt,
    });

    await sendLicenseDeliveryEmail(app, view);
    await logLicenseEvent({
      type: "trial.started",
      actor: String((admin as { email?: string }).email || admin.id),
      appId,
      licenseId: view.id,
      message: `Trial started for ${view.customerEmail} (${days} days)`,
    });

    return NextResponse.json({ license: view }, { status: 201 });
  } catch (error) {
    console.error("[admin/licensing/trials POST]", error);
    return NextResponse.json({ error: "Could not start the trial." }, { status: 500 });
  }
}
