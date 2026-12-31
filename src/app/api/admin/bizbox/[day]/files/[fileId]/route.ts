import { NextResponse } from "next/server";
import { jsonError, requireAdminApi } from "@/lib/marketplace/api";
import { isValidBizBoxDay } from "@/lib/bizbox/release";
import { getBizBoxFile } from "@/lib/bizbox/db";
import { deleteBizBoxFile } from "@/lib/bizbox/files";
import { BizBoxFile } from "@/lib/models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Deletes one uploaded resource and its stored blob. */
export async function DELETE(
  _request: Request,
  ctx: { params: Promise<{ day: string; fileId: string }> }
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { day: dayParam, fileId } = await ctx.params;
  const day = Number(dayParam);
  if (!isValidBizBoxDay(day)) return jsonError("That box day does not exist.", 404);

  const file = await getBizBoxFile(fileId);
  if (!file || file.day !== day) return jsonError("That file was not found.", 404);

  try {
    await BizBoxFile.deleteOne({ _id: file.id, day }).exec();
    await deleteBizBoxFile(file.gridId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/bizbox files DELETE]", error);
    return jsonError("Could not delete the file. Try again.", 500);
  }
}
