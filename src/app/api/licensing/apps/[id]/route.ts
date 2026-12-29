import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { parseAppPatch } from "@/lib/licensing/rules";
import { appViewWithCounts, readJsonBody } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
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
      return NextResponse.json({ error: "Send the app changes as JSON." }, { status: 400 });
    }

    const parsed = parseAppPatch(body);
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.message }, { status: 400 });
    }

    await dbConnect();
    const doc = await LicenseApp.findOneAndUpdate(
      { _id: id, userId: user.id },
      { $set: parsed.value },
      { new: true }
    ).lean();

    if (!doc) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    return NextResponse.json({ app: await appViewWithCounts(user.id, doc) });
  } catch (error) {
    console.error("[licensing/app PATCH]", error);
    return NextResponse.json({ error: "Could not update the app." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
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
    const app = await LicenseApp.findOneAndDelete({ _id: id, userId: user.id })
      .select("_id")
      .lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    await License.deleteMany({ appId: id, userId: user.id });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[licensing/app DELETE]", error);
    return NextResponse.json({ error: "Could not delete the app." }, { status: 500 });
  }
}
