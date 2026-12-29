import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { License } from "@/lib/licensing/models";
import { patchLicense, readJsonBody } from "@/lib/licensing/server";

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
    return NextResponse.json({ license: result.license });
  } catch (error) {
    console.error("[admin/licensing/license PATCH]", error);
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
    const deleted = await License.findByIdAndDelete(id).select("_id appId").lean();
    if (!deleted) {
      return NextResponse.json({ error: "License not found." }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, appId: deleted.appId });
  } catch (error) {
    console.error("[admin/licensing/license DELETE]", error);
    return NextResponse.json({ error: "Could not delete the license." }, { status: 500 });
  }
}
