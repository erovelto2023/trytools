import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import {
  DEFAULT_LICENSE_SETTINGS,
  LICENSE_SETTING_BOUNDS,
  getLicenseSettings,
  saveLicenseSettings,
} from "@/lib/licensing/settings";
import { parseBoundedInt } from "@/lib/licensing/rules";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import { readJsonBody } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const FIELDS = ["offlineGraceDays", "checkIntervalHours", "defaultTrialDays"] as const;

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const settings = await getLicenseSettings();
    return NextResponse.json({
      settings,
      bounds: LICENSE_SETTING_BOUNDS,
      defaults: DEFAULT_LICENSE_SETTINGS,
    });
  } catch (error) {
    console.error("[admin/licensing/settings GET]", error);
    return NextResponse.json({ error: "Could not load settings." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the settings as JSON." }, { status: 400 });
    }

    await dbConnect();
    const current = await getLicenseSettings();
    const next = { ...current };
    let changed = false;

    for (const field of FIELDS) {
      if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
      const bounds = LICENSE_SETTING_BOUNDS[field];
      const parsed = parseBoundedInt(body[field], bounds.min, bounds.max);
      if (parsed === null) {
        return NextResponse.json(
          { error: `${field} must be a whole number from ${bounds.min} to ${bounds.max}.` },
          { status: 400 }
        );
      }
      next[field] = parsed;
      changed = true;
    }

    if (!changed) {
      return NextResponse.json({ error: "Send at least one setting to update." }, { status: 400 });
    }

    await saveLicenseSettings(next);

    await logLicenseEvent({
      type: "settings.updated",
      actor: admin.email || admin.id,
      message: `Settings saved: offline grace ${next.offlineGraceDays}d, check interval ${next.checkIntervalHours}h, trial ${next.defaultTrialDays}d`,
    });
    void dispatchLicenseWebhooks("settings.updated", {
      offlineGraceDays: next.offlineGraceDays,
      checkIntervalHours: next.checkIntervalHours,
      defaultTrialDays: next.defaultTrialDays,
    });

    return NextResponse.json({ settings: next });
  } catch (error) {
    console.error("[admin/licensing/settings PATCH]", error);
    return NextResponse.json({ error: "Could not save settings." }, { status: 500 });
  }
}
