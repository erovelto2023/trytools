import { NextResponse } from "next/server";
import { jsonError, requireAdminApi } from "@/lib/marketplace/api";
import { recordProductFile } from "@/lib/marketplace/commerce";
import { deleteStoredFile } from "@/lib/marketplace/files";
import { logAudit } from "@/lib/marketplace/data";
import { MAX_PRODUCT_FILE_BYTES } from "@/lib/marketplace/core";
import { cleanFilename, fileExtension, isAllowedProductFile, PRIVATE_FILE_EXTENSIONS, storePrivateFile } from "@/lib/marketplace/files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uploads a private product file (multipart form: file, optional version). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  let form: FormData | null = null;
  try {
    form = await req.formData();
  } catch {
    return jsonError("Upload a file with the form field 'file'.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError("Choose a file to upload.");
  if (file.size <= 0) return jsonError("The file is empty.");
  if (file.size > MAX_PRODUCT_FILE_BYTES) return jsonError(`File is too large. The limit is ${Math.round(MAX_PRODUCT_FILE_BYTES / (1024 * 1024))} MB.`);
  const filename = cleanFilename(file.name);
  if (!isAllowedProductFile(filename)) {
    return jsonError(`This file type (.${fileExtension(filename) || "?"}) is not allowed. Allowed: ${PRIVATE_FILE_EXTENSIONS.join(", ")}.`);
  }
  const version = String(form.get("version") ?? "1.0").trim().slice(0, 30) || "1.0";
  let gridId: unknown = null;
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    gridId = await storePrivateFile(buffer, filename, file.type || "application/octet-stream", { productId: id, uploadedBy: auth.admin.email });
    const recorded = await recordProductFile({ productId: id, filename, mimeType: file.type || "application/octet-stream", size: file.size, gridId, version });
    if (!recorded.ok) {
      await deleteStoredFile(gridId);
      return jsonError(recorded.error || "Could not save the file record.", 404);
    }
    await logAudit(auth.admin.email, "product.file.upload", "product", id, `${filename} (${Math.round(file.size / 1024)} KB)`);
    return NextResponse.json({ ok: true, id: recorded.id });
  } catch {
    if (gridId) await deleteStoredFile(gridId);
    return jsonError("Could not store the file. Try again.", 500);
  }
}
