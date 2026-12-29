import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp, LicensePlan } from "@/lib/licensing/models";
import { parseBoundedInt, parseFeaturesList } from "@/lib/licensing/rules";
import { planView } from "@/lib/licensing/plans";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

const INTERVALS = ["one_time", "month", "year", "lifetime"] as const;

function hasOwn(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function parsePlanPatch(
  body: Record<string, unknown>
): { ok: true; value: Record<string, unknown> } | { ok: false; message: string } {
  const value: Record<string, unknown> = {};

  if (hasOwn(body, "name")) {
    const name = String(body.name ?? "").replace(/\s+/g, " ").trim();
    if (name.length < 2 || name.length > 40) {
      return { ok: false, message: "Enter a plan name from 2 to 40 characters." };
    }
    value.name = name;
  }
  if (hasOwn(body, "description")) {
    value.description = String(body.description ?? "").trim().slice(0, 200);
  }
  if (hasOwn(body, "priceCents")) {
    const priceCents = parseBoundedInt(body.priceCents, 0, 100_000_000);
    if (priceCents === null) {
      return { ok: false, message: "Enter the plan price in cents as a whole number." };
    }
    value.priceCents = priceCents;
  }
  if (hasOwn(body, "currency")) {
    const currency = String(body.currency ?? "").trim().toUpperCase();
    if (currency && !/^[A-Z]{3}$/.test(currency)) {
      return { ok: false, message: "Use a three-letter currency code, such as USD." };
    }
    value.currency = currency || "USD";
  }
  if (hasOwn(body, "interval")) {
    const interval = String(body.interval ?? "");
    if (!INTERVALS.includes(interval as (typeof INTERVALS)[number])) {
      return { ok: false, message: "Choose a valid billing interval." };
    }
    value.interval = interval;
  }
  if (hasOwn(body, "features")) {
    const features = parseFeaturesList(body.features);
    if (!features.ok) return { ok: false, message: features.message };
    value.features = features.value;
  }
  if (hasOwn(body, "accessDays")) {
    const accessDays = parseBoundedInt(body.accessDays, 0, 3650);
    if (accessDays === null) {
      return { ok: false, message: "Access days must be a whole number from 0 to 3650." };
    }
    value.accessDays = accessDays;
  }
  if (hasOwn(body, "maxDevices")) {
    const maxDevices = parseBoundedInt(body.maxDevices, 0, 50);
    if (maxDevices === null) {
      return { ok: false, message: "The device limit must be a whole number from 0 to 50." };
    }
    value.maxDevices = maxDevices;
  }
  if (hasOwn(body, "isDefault")) {
    if (typeof body.isDefault !== "boolean") {
      return { ok: false, message: "isDefault must be true or false." };
    }
    value.isDefault = body.isDefault;
  }

  if (Object.keys(value).length === 0) {
    return { ok: false, message: "Send at least one field to update." };
  }
  return { ok: true, value };
}

export async function PATCH(request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  try {
    const raw: unknown = await request.json().catch(() => null);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Send the plan changes as JSON." }, { status: 400 });
    }
    const body = raw as Record<string, unknown>;

    const parsed = parsePlanPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.message }, { status: 400 });
    }

    await dbConnect();
    const current = await LicensePlan.findById(id).lean();
    if (!current) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    if (parsed.value.name !== undefined) {
      const nameKey = String(parsed.value.name).trim().toLowerCase();
      const siblings = await LicensePlan.find({ appId: current.appId, _id: { $ne: id } })
        .select("name")
        .lean();
      if (siblings.some((plan) => String(plan.name ?? "").trim().toLowerCase() === nameKey)) {
        return NextResponse.json(
          { error: `A plan named “${String(parsed.value.name)}” already exists for this app.` },
          { status: 409 }
        );
      }
    }

    if (parsed.value.isDefault === true) {
      await LicensePlan.updateMany(
        { appId: current.appId, _id: { $ne: id } },
        { $set: { isDefault: false } }
      );
    }

    const updated = await LicensePlan.findByIdAndUpdate(
      id,
      { $set: parsed.value },
      { new: true }
    ).lean();
    if (!updated) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    const app = await LicenseApp.findById(updated.appId).select("name").lean();
    const appName = String(app?.name ?? "");
    const appNameById = new Map([[String(updated.appId), appName]]);

    await logLicenseEvent({
      type: "plan.updated",
      actor: String((admin as { email?: string }).email || admin.id),
      appId: String(updated.appId),
      message: `Plan “${String(updated.name)}” updated for ${appName || "app"}`,
    });
    void dispatchLicenseWebhooks("plan.updated", {
      planId: id,
      appId: String(updated.appId),
      appName,
      name: String(updated.name ?? ""),
      priceCents: Number(updated.priceCents) || 0,
      currency: String(updated.currency ?? "USD"),
      interval: String(updated.interval ?? "one_time"),
      features: Array.isArray(updated.features) ? updated.features : [],
      isDefault: Boolean(updated.isDefault),
    });

    return NextResponse.json({
      plan: planView(updated as unknown as Parameters<typeof planView>[0], appNameById),
    });
  } catch (error) {
    console.error("[admin/licensing/plan PATCH]", error);
    return NextResponse.json({ error: "Could not update the plan." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  try {
    await dbConnect();
    const deleted = await LicensePlan.findByIdAndDelete(id).select("_id appId name").lean();
    if (!deleted) {
      return NextResponse.json({ error: "Plan not found." }, { status: 404 });
    }

    await logLicenseEvent({
      type: "plan.deleted",
      actor: String((admin as { email?: string }).email || admin.id),
      appId: String(deleted.appId ?? ""),
      message: `Plan “${String(deleted.name ?? "")}” deleted`,
    });
    void dispatchLicenseWebhooks("plan.deleted", {
      planId: id,
      appId: String(deleted.appId ?? ""),
      name: String(deleted.name ?? ""),
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[admin/licensing/plan DELETE]", error);
    return NextResponse.json({ error: "Could not delete the plan." }, { status: 500 });
  }
}
