import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp } from "@/lib/licensing/models";
import { LICENSE_LIMITS, parseAppCreate } from "@/lib/licensing/rules";
import {
  appView,
  countsForApps,
  newAppKey,
  readJsonBody,
} from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to manage licenses." }, { status: 401 });
  }

  try {
    await dbConnect();
    const apps = await LicenseApp.find({ userId: user.id })
      .sort({ createdAt: -1 })
      .lean();
    const counts = await countsForApps(
      user.id,
      apps.map((app) => String(app._id))
    );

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
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to manage licenses." }, { status: 401 });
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
    const existing = await LicenseApp.countDocuments({ userId: user.id });
    if (existing >= LICENSE_LIMITS.maxAppsPerUser) {
      return NextResponse.json(
        { error: `You reached the limit of ${LICENSE_LIMITS.maxAppsPerUser} apps.` },
        { status: 400 }
      );
    }

    const { key, hash, hint } = newAppKey();
    const doc = await LicenseApp.create({
      userId: user.id,
      ...parsed.value,
      keyHash: hash,
      keyHint: hint,
      keyCreatedAt: new Date(),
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
