import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { LICENSE_LIMITS, parseLicenseBatch } from "@/lib/licensing/rules";
import { insertLicenseKeys, licenseView, readJsonBody } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to manage licenses." }, { status: 401 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "App not found." }, { status: 404 });
  }

  try {
    await dbConnect();
    const app = await LicenseApp.findOne({ _id: id, userId: user.id })
      .select("_id")
      .lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    const docs = await License.find({ appId: id, userId: user.id })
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
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to manage licenses." }, { status: 401 });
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
    const app = await LicenseApp.findOne({ _id: id, userId: user.id }).lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    const existing = await License.countDocuments({ appId: id, userId: user.id });
    if (existing + parsed.value.quantity > LICENSE_LIMITS.maxLicensesPerApp) {
      return NextResponse.json(
        {
          error: `An app can hold up to ${LICENSE_LIMITS.maxLicensesPerApp} license keys. You have ${existing}.`,
        },
        { status: 400 }
      );
    }

    const created = await insertLicenseKeys(app.keyPrefix, parsed.value.quantity, {
      userId: user.id,
      appId: id,
      plan: parsed.value.plan,
      customerName: parsed.value.customerName,
      customerEmail: parsed.value.customerEmail,
      maxDevices: parsed.value.maxDevices ?? app.defaultMaxDevices,
      expiresAt: parsed.value.expiresAt,
      notes: parsed.value.notes,
    });
    if (!created) {
      return NextResponse.json(
        { error: "Could not make unique license keys. Try again." },
        { status: 500 }
      );
    }

    const now = new Date();
    return NextResponse.json(
      { licenses: created.map((doc) => licenseView(doc, now)) },
      { status: 201 }
    );
  } catch (error) {
    console.error("[licensing/app licenses POST]", error);
    return NextResponse.json({ error: "Could not create license keys." }, { status: 500 });
  }
}
