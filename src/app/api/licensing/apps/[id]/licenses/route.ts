import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { LICENSE_LIMITS, parseFeaturesList, parseLicenseBatch } from "@/lib/licensing/rules";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import { sendLicenseDeliveryEmail } from "@/lib/licensing/email";
import { insertLicenseKeys, licenseView, readJsonBody } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "App not found." }, { status: 404 });
  }

  try {
    await dbConnect();
    const app = await LicenseApp.findOne({ _id: id })
      .select("_id")
      .lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    const docs = await License.find({ appId: id })
      .sort({ createdAt: -1 })
      .limit(LICENSE_LIMITS.maxLicensesPerApp)
      .lean();
    const now = new Date();
    return NextResponse.json({ licenses: docs.map((doc) => licenseView(doc, now)) });
  } catch (error) {
    console.error("[licensing/app licenses GET]", error);
    return NextResponse.json({ error: "Could not load license keys." }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "App not found." }, { status: 404 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the license details as JSON." }, { status: 400 });
    }

    const parsed = parseLicenseBatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.message }, { status: 400 });
    }

    await dbConnect();
    const app = await LicenseApp.findOne({ _id: id }).lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    const existing = await License.countDocuments({ appId: id });
    if (existing + parsed.value.quantity > LICENSE_LIMITS.maxLicensesPerApp) {
      return NextResponse.json(
        {
          error: `An app can hold up to ${LICENSE_LIMITS.maxLicensesPerApp} license keys. You have ${existing}.`,
        },
        { status: 400 }
      );
    }

    let extraFeatures: string[] = [];
    if (body.features !== undefined) {
      const features = parseFeaturesList(body.features);
      if (!features.ok) {
        return NextResponse.json({ error: features.message }, { status: 400 });
      }
      const allowed = new Set((app.features ?? []).map((item) => String(item.key ?? "")));
      extraFeatures = features.value.filter((key) => allowed.has(key));
    }

    const created = await insertLicenseKeys(app.keyPrefix, parsed.value.quantity, {
      userId: String(app.userId || admin.id),
      appId: id,
      plan: parsed.value.plan,
      customerName: parsed.value.customerName,
      customerEmail: parsed.value.customerEmail,
      maxDevices: parsed.value.maxDevices ?? app.defaultMaxDevices,
      expiresAt: parsed.value.expiresAt,
      notes: parsed.value.notes,
      versionLimit: parsed.value.versionLimit,
      features: extraFeatures,
    });
    if (!created) {
      return NextResponse.json(
        { error: "Could not make unique license keys. Try again." },
        { status: 500 }
      );
    }

    const now = new Date();
    const views = created.map((doc) => licenseView(doc, now));
    const actor = String((admin as { email?: string }).email || admin.id);
    const productId = app.productId ?? "";
    for (const view of views) {
      void dispatchLicenseWebhooks("license.created", {
        licenseId: view.id,
        appId: id,
        productId,
        appName: app.name,
        licenseKey: view.key,
        plan: view.plan,
        customerName: view.customerName,
        customerEmail: view.customerEmail,
        status: view.status,
        isTrial: view.isTrial,
        expiresAt: view.expiresAt,
      });
    }
    if (views.length === 1 && views[0] && views[0].customerEmail) {
      await sendLicenseDeliveryEmail(app, views[0]);
    }
    await logLicenseEvent({
      type: views[0]?.isTrial ? "trial.created" : "license.created",
      actor,
      appId: id,
      licenseId: views[0]?.id,
      message:
        views.length === 1
          ? `License ${views[0]?.key} created for “${app.name}”`
          : `${views.length} license keys created for “${app.name}”`,
    });

    return NextResponse.json({ licenses: views }, { status: 201 });
  } catch (error) {
    console.error("[licensing/app licenses POST]", error);
    return NextResponse.json({ error: "Could not create license keys." }, { status: 500 });
  }
}
