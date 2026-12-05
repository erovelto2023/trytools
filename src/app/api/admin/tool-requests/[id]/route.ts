import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { ToolRequest } from "@/lib/models";

const STATUSES = ["new", "reviewed"] as const;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const status = String(body.status ?? "");
    if (!STATUSES.includes(status as (typeof STATUSES)[number])) {
      return NextResponse.json({ error: "Unknown request status." }, { status: 400 });
    }

    await dbConnect();
    const doc = await ToolRequest.findByIdAndUpdate(id, { $set: { status } }, { new: true })
      .select("status")
      .lean();

    if (!doc) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }

    return NextResponse.json({ ok: true, status: doc.status });
  } catch (error) {
    console.error("[admin/tool-requests PATCH]", error);
    return NextResponse.json({ error: "Could not update this request." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;

  try {
    await dbConnect();
    const deleted = await ToolRequest.findByIdAndDelete(id).select("toolName").lean();
    if (!deleted) {
      return NextResponse.json({ error: "Request not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, toolName: deleted.toolName });
  } catch (error) {
    console.error("[admin/tool-requests DELETE]", error);
    return NextResponse.json({ error: "Could not delete this request." }, { status: 500 });
  }
}
