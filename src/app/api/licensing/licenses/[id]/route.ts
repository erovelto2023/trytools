import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { License } from "@/lib/licensing/models";
import { patchLicense, readJsonBody } from "@/lib/licensing/server";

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
    return NextResponse.json({ error: "License not found." }, { status: 404 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body) {
      return NextResponse.json({ error: "Send the license changes as JSON." }, { status: 400 });
    }

    await dbConnect();
    const result = await patchLicense({ _id: id, userId: user.id }, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json({ license: result.license });
  } catch (error) {
    console.error("[licensing/license PATCH]", error);
    return NextResponse.json({ error: "Could not update the license." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to manage licenses." }, { status: 401 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "License not found." }, { status: 404 });
  }

  try {
    await dbConnect();
    const deleted = await License.findOneAndDelete({ _id: id, userId: user.id })
      .select("_id")
      .lean();
    if (!deleted) {
      return NextResponse.json({ error: "License not found." }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[licensing/license DELETE]", error);
    return NextResponse.json({ error: "Could not delete the license." }, { status: 500 });
  }
}
