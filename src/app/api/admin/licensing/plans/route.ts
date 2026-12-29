import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp, LicensePlan, type LicensePlanDoc } from "@/lib/licensing/models";
import { parseBoundedInt, parseFeaturesList } from "@/lib/licensing/rules";
import { planView } from "@/lib/licensing/plans";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import type { LicensePlanView } from "@/lib/licensing/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const INTERVALS = ["one_time", "month", "year", "lifetime"] as const;
type PlanInterval = (typeof INTERVALS)[number];

function hasOwn(body: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(body, key);
}

function parsePlanFields(
  body: Record<string, unknown>,
  mode: "create" | "patch"
): { ok: true; value: Record<string, unknown> } | { ok: false; message: string } {
  const value: Record<string, unknown> = {};
  const want = (key: string) => mode === "create" || hasOwn(body, key);

  if (want("name")) {
    const name = String(body.name ?? "").replace(/\s+/g, " ").trim();
    if (name.length < 2 || name.length > 40) {
      return { ok: false, message: "Enter a plan name from 2 to 40 characters." };
    }
    value.name = name;
  }

  if (want("description")) {
    value.description = String(body.description ?? "").trim().slice(0, 200);
  }

  if (want("priceCents")) {
    const priceCents = parseBoundedInt(body.priceCents ?? 0, 0, 100_000_000);
    if (priceCents === null) {
      return { ok: false, message: "Enter the plan price in cents as a whole number." };
    }
    value.priceCents = priceCents;
  }

  if (want("currency")) {
    const currency = String(body.currency ?? "").trim().toUpperCase();
    if (currency && !/^[A-Z]{3}$/.test(currency)) {
      return { ok: false, message: "Use a three-letter currency code, such as USD." };
    }
    value.currency = currency || "USD";
  }

  if (want("interval")) {
    const raw = body.interval === undefined || body.interval === null ? "" : String(body.interval);
    const interval = (raw || "one_time") as PlanInterval;
    if (!INTERVALS.includes(interval)) {
      return { ok: false, message: "Choose a valid billing interval." };
    }
    value.interval = interval;
  }

  if (want("features")) {
    const features = parseFeaturesList(body.features ?? []);
    if (!features.ok) return { ok: false, message: features.message };
    value.features = features.value;
  }

  if (want("accessDays")) {
    const accessDays = parseBoundedInt(body.accessDays ?? 0, 0, 3650);
    if (accessDays === null) {
      return { ok: false, message: "Access days must be a whole number from 0 to 3650." };
    }
    value.accessDays = accessDays;
  }

  if (want("maxDevices")) {
    const maxDevices = parseBoundedInt(body.maxDevices ?? 0, 0, 50);
    if (maxDevices === null) {
      return { ok: false, message: "The device limit must be a whole number from 0 to 50." };
    }
    value.maxDevices = maxDevices;
  }

  if (want("isDefault")) {
    if (body.isDefault !== undefined && typeof body.isDefault !== "boolean") {
      return { ok: false, message: "isDefault must be true or false." };
    }
    value.isDefault = Boolean(body.isDefault);
  }

  return { ok: true, value };
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const [appDocs, planDocs] = await Promise.all([
      LicenseApp.find().select("name").lean(),
      LicensePlan.find().lean(),
    ]);
    const appNameById = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "")]));
    const plans: LicensePlanView[] = planDocs
      .map((doc) => planView(doc as unknown as LicensePlanDoc & { _id: unknown }, appNameById))
      .sort(
        (a, b) => a.appName.localeCompare(b.appName) || a.name.localeCompare(b.name)
      );
    return NextResponse.json({ plans });
  } catch (error) {
    console.error("[admin/licensing/plans GET]", error);
    return NextResponse.json({ error: "Could not load plans." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const raw: unknown = await request.json().catch(() => null);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return NextResponse.json({ error: "Send the plan details as JSON." }, { status: 400 });
    }
    const body = raw as Record<string, unknown>;

    const appId = typeof body.appId === "string" ? body.appId.trim() : "";
    if (!isValidObjectId(appId)) {
      return NextResponse.json({ error: "Choose an app for the plan." }, { status: 400 });
    }

    const parsed = parsePlanFields(body, "create");
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.message }, { status: 400 });
    }
    const fields = parsed.value;

    await dbConnect();
    const app = await LicenseApp.findById(appId).select("_id name").lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    const nameKey = String(fields.name).trim().toLowerCase();
    const siblings = await LicensePlan.find({ appId }).select("name").lean();
    if (siblings.some((plan) => String(plan.name ?? "").trim().toLowerCase() === nameKey)) {
      return NextResponse.json(
        { error: `A plan named “${String(fields.name)}” already exists for this app.` },
        { status: 409 }
      );
    }

    if (fields.isDefault) {
      await LicensePlan.updateMany({ appId }, { $set: { isDefault: false } });
    }

    const created = await LicensePlan.create({
      appId,
      name: fields.name,
      description: fields.description,
      priceCents: fields.priceCents,
      currency: fields.currency,
      interval: fields.interval,
      features: fields.features,
      accessDays: fields.accessDays,
      maxDevices: fields.maxDevices,
      isDefault: fields.isDefault,
    });
    const doc = created.toObject() as unknown as LicensePlanDoc & { _id: unknown };

    await logLicenseEvent({
      type: "plan.created",
      actor: String((admin as { email?: string }).email || admin.id),
      appId,
      message: `Plan “${String(fields.name)}” created for ${app.name}`,
    });
    void dispatchLicenseWebhooks("plan.created", {
      planId: String(doc._id),
      appId,
      appName: String(app.name ?? ""),
      name: String(fields.name),
      priceCents: Number(fields.priceCents) || 0,
      currency: String(fields.currency ?? "USD"),
      interval: String(fields.interval ?? "one_time"),
      features: Array.isArray(fields.features) ? fields.features : [],
      isDefault: Boolean(fields.isDefault),
    });

    const appNameById = new Map([[appId, String(app.name ?? "")]]);
    return NextResponse.json({ plan: planView(doc, appNameById) }, { status: 201 });
  } catch (error) {
    console.error("[admin/licensing/plans POST]", error);
    return NextResponse.json({ error: "Could not create the plan." }, { status: 500 });
  }
}
