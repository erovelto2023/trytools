import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { License } from "@/lib/licensing/models";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import { patchLicense, readJsonBody } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

function eventTypeFor(body: Record<string, unknown>): string {
  if (body.convertTrial === true) return "license.trial_converted";
  if (body.status === "revoked") return "license.revoked";
  if (body.status === "suspended") return "license.suspended";
  if (body.status === "active") return "license.restored";
  return "license.updated";
}

export async function PATCH(request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "License not found." }, { status: 404 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the license changes as JSON." }, { status: 400 });
    }

    await dbConnect();
    const result = await patchLicense({ _id: id }, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const license = result.license;
    const type = eventTypeFor(body);
    await logLicenseEvent({
      type,
      actor: String((admin as { email?: string }).email || admin.id),
      appId: license.appId,
      licenseId: license.id,
      message: `${license.key} · ${type.replace("license.", "")}`,
    });
    void dispatchLicenseWebhooks(type, {
      licenseId: license.id,
      appId: license.appId,
      licenseKey: license.key,
      plan: license.plan,
      customerName: license.customerName,
      customerEmail: license.customerEmail,
      status: license.status,
      isTrial: license.isTrial,
      expiresAt: license.expiresAt,
    });

    return NextResponse.json({ license });
  } catch (error) {
    console.error("[licensing/license PATCH]", error);
    return NextResponse.json({ error: "Could not update the license." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "License not found." }, { status: 404 });
  }

  try {
    await dbConnect();
    const deleted = await License.findOneAndDelete({ _id: id })
      .select("_id appId key")
      .lean();
    if (!deleted) {
      return NextResponse.json({ error: "License not found." }, { status: 404 });
    }
    await logLicenseEvent({
      type: "license.deleted",
      actor: String((admin as { email?: string }).email || admin.id),
      appId: deleted.appId,
      message: `License ${deleted.key} deleted`,
    });
    void dispatchLicenseWebhooks("license.deleted", {
      licenseId: String(deleted._id),
      appId: deleted.appId,
      licenseKey: deleted.key,
    });
    return NextResponse.json({ deleted: true, appId: deleted.appId });
  } catch (error) {
    console.error("[licensing/license DELETE]", error);
    return NextResponse.json({ error: "Could not delete the license." }, { status: 500 });
  }
}
