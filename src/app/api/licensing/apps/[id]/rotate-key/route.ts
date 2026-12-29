import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp } from "@/lib/licensing/models";
import { appViewWithCounts, newAppKey } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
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
    const { key, hash, hint } = newAppKey();
    const doc = await LicenseApp.findOneAndUpdate(
      { _id: id },
      { $set: { keyHash: hash, keyHint: hint, keyCreatedAt: new Date() } },
      { new: true }
    ).lean();

    if (!doc) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    return NextResponse.json({
      app: await appViewWithCounts(doc),
      appKey: key,
    });
  } catch (error) {
    console.error("[licensing/app rotate-key POST]", error);
    return NextResponse.json({ error: "Could not replace the app key." }, { status: 500 });
  }
}
