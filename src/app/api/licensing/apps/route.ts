import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp, LicensePlan } from "@/lib/licensing/models";
import { LICENSE_LIMITS, parseAppCreate } from "@/lib/licensing/rules";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import {
  appView,
  countsForApps,
  newAppKey,
  newProductId,
  readJsonBody,
} from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const apps = await LicenseApp.find().sort({ createdAt: -1 }).lean();
    const counts = await countsForApps(apps.map((app) => String(app._id)));

    return NextResponse.json({
      apps: apps.map((app) =>
        appView(
          app,
          counts.get(String(app._id)) ?? { licenseCount: 0, activationCount: 0 }
        )
      ),
    });
  } catch (error) {
    console.error("[licensing/apps GET]", error);
    return NextResponse.json({ error: "Could not load your apps." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the app details as JSON." }, { status: 400 });
    }

    const parsed = parseAppCreate(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.message }, { status: 400 });
    }

    await dbConnect();
    const existing = await LicenseApp.countDocuments();
    if (existing >= LICENSE_LIMITS.maxAppsPerUser) {
      return NextResponse.json(
        { error: `You reached the limit of ${LICENSE_LIMITS.maxAppsPerUser} apps.` },
        { status: 400 }
      );
    }

    const { key, hash, hint } = newAppKey();
    const doc = await LicenseApp.create({
      userId: admin.id,
      productId: newProductId(),
      ...parsed.value,
      keyHash: hash,
      keyHint: hint,
      keyCreatedAt: new Date(),
    });

    await LicensePlan.create({
      appId: String(doc._id),
      name: "Standard",
      description: "Default plan",
      priceCents: 0,
      currency: "USD",
      interval: "one_time",
      features: [],
      accessDays: 0,
      maxDevices: doc.defaultMaxDevices || 1,
      isDefault: true,
    }).catch((planError) => {
      console.error("[licensing/apps default plan]", planError);
    });

    const actor = String((admin as { email?: string }).email || admin.id);
    await logLicenseEvent({
      type: "app.created",
      actor,
      appId: String(doc._id),
      message: `App “${doc.name}” created`,
    });
    void dispatchLicenseWebhooks("app.created", {
      appId: String(doc._id),
      productId: doc.productId ?? "",
      appName: doc.name,
      version: doc.version,
    });

    return NextResponse.json(
      {
        app: appView(doc, { licenseCount: 0, activationCount: 0 }),
        appKey: key,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[licensing/apps POST]", error);
    return NextResponse.json({ error: "Could not create the app." }, { status: 500 });
  }
}
