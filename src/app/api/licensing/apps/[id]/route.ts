import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import {
  License,
  LicenseApiLog,
  LicenseApp,
  LicenseEmailLog,
  LicenseEvent,
  LicensePlan,
} from "@/lib/licensing/models";
import { parseAppPatch } from "@/lib/licensing/rules";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import { appViewWithCounts, ensureAppProductId, readJsonBody } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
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
      return NextResponse.json({ error: "Send the app changes as JSON." }, { status: 400 });
    }

    const parsed = parseAppPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.message }, { status: 400 });
    }

    await dbConnect();
    const doc = await LicenseApp.findOneAndUpdate(
      { _id: id },
      { $set: parsed.value },
      { new: true }
    ).lean();

    if (!doc) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    await ensureAppProductId(doc);
    const actor = String((admin as { email?: string }).email || admin.id);
    await logLicenseEvent({
      type: "app.updated",
      actor,
      appId: id,
      message: `App “${doc.name}” updated`,
    });
    void dispatchLicenseWebhooks("app.updated", {
      appId: id,
      productId: doc.productId ?? "",
      appName: doc.name,
      version: doc.version,
      marketplaceProductId: doc.marketplaceProductId ?? "",
    });

    return NextResponse.json({ app: await appViewWithCounts(doc) });
  } catch (error) {
    console.error("[licensing/app PATCH]", error);
    return NextResponse.json({ error: "Could not update the app." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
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
    const app = await LicenseApp.findOneAndDelete({ _id: id })
      .select("_id name productId")
      .lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    const [licenses, plans, events, apiLogs, emails] = await Promise.all([
      License.deleteMany({ appId: id }),
      LicensePlan.deleteMany({ appId: id }),
      LicenseEvent.deleteMany({ appId: id }),
      LicenseApiLog.deleteMany({ appId: id }),
      LicenseEmailLog.deleteMany({ appId: id }),
    ]);
    await logLicenseEvent({
      type: "app.deleted",
      actor: String((admin as { email?: string }).email || admin.id),
      message: `App “${app.name}” deleted`,
    });
    void dispatchLicenseWebhooks("app.deleted", {
      appId: id,
      productId: app.productId ?? "",
      appName: app.name,
      deleted: {
        licenses: licenses.deletedCount ?? 0,
        plans: plans.deletedCount ?? 0,
        events: events.deletedCount ?? 0,
        apiLogs: apiLogs.deletedCount ?? 0,
        emails: emails.deletedCount ?? 0,
      },
    });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[licensing/app DELETE]", error);
    return NextResponse.json({ error: "Could not delete the app." }, { status: 500 });
  }
}
