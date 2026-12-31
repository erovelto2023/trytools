import { NextResponse } from "next/server";
import { jsonError, requireAdminApi } from "@/lib/marketplace/api";
import { FILE_SECTIONS } from "@/lib/bizbox/content";
import { isValidBizBoxDay } from "@/lib/bizbox/release";
import { createBizBoxFile } from "@/lib/bizbox/db";
import {
  MAX_BIZBOX_FILE_BYTES,
  cleanFilename,
  deleteBizBoxFile,
  isAllowedProductFile,
  storeBizBoxFile,
} from "@/lib/bizbox/files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uploads a resource for one day (multipart form: file, optional section and description). */
export async function POST(request: Request, ctx: { params: Promise<{ day: string }> }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { day: dayParam } = await ctx.params;
  const day = Number(dayParam);
  if (!isValidBizBoxDay(day)) return jsonError("That box day does not exist.", 404);

  let form: FormData | null = null;
  try {
    form = await request.formData();
  } catch {
    return jsonError("Upload a file with the form field 'file'.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError("Choose a file to upload.");
  if (file.size <= 0) return jsonError("The file is empty.");
  if (file.size > MAX_BIZBOX_FILE_BYTES) {
    return jsonError(`The file is too large. The limit is ${Math.round(MAX_BIZBOX_FILE_BYTES / (1024 * 1024))} MB.`);
  }

  const name = cleanFilename(file.name);
  if (!isAllowedProductFile(name)) {
    return jsonError("This file type is not allowed. Use a PDF, document, spreadsheet, image, audio or video file.");
  }

  const rawSection = String(form.get("section") ?? "").trim();
  const section = (FILE_SECTIONS as readonly string[]).includes(rawSection) ? rawSection : "Other";
  const description = String(form.get("description") ?? "").trim().slice(0, 400);

  let gridId = "";
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    gridId = await storeBizBoxFile(buffer, name, file.type || "application/octet-stream", {
      day: String(day),
      uploadedBy: auth.admin.email,
    });
    const created = await createBizBoxFile({
      day,
      name,
      mime: file.type || "application/octet-stream",
      size: file.size,
      section,
      description,
      gridId,
      uploadedBy: auth.admin.email,
    });
    return NextResponse.json({ ok: true, file: created });
  } catch (error) {
    if (gridId) await deleteBizBoxFile(gridId);
    console.error("[admin/bizbox files POST]", error);
    return jsonError("Could not store the file. Try again.", 500);
  }
}
