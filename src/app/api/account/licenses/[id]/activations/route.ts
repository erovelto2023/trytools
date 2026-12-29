import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { deviceIdFromQuery, pullDevice } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to manage your licenses." }, { status: 401 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "License not found." }, { status: 404 });
  }

  const deviceId = deviceIdFromQuery(request);
  if (!deviceId) {
    return NextResponse.json({ error: "Choose a device to remove." }, { status: 400 });
  }

  try {
    await dbConnect();
    const email = user.email.trim().toLowerCase();
    const result = await pullDevice(
      { _id: id, $or: [{ buyerUserId: user.id }, { customerEmail: email }] },
      deviceId
    );
    if (!result) {
      return NextResponse.json({ error: "License not found." }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error("[account/license activations DELETE]", error);
    return NextResponse.json({ error: "Could not remove that device." }, { status: 500 });
  }
}
