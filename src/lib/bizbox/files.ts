/**
 * Private file storage for Business in a Box resources, backed by GridFS.
 * Files are never public. The download route checks the member's plan first.
 */
import mongoose from "mongoose";
import type { Readable } from "node:stream";
import { dbConnect } from "@/lib/mongodb";
import { cleanFilename, isAllowedProductFile, toWebStream } from "@/lib/marketplace/files";

export { cleanFilename, isAllowedProductFile, toWebStream };

export const BIZBOX_FILE_BUCKET = "bizboxFiles";
export const MAX_BIZBOX_FILE_BYTES = 50 * 1024 * 1024;

function bucket(): mongoose.mongo.GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) throw new Error("Database is not connected");
  return new mongoose.mongo.GridFSBucket(db, { bucketName: BIZBOX_FILE_BUCKET });
}

/** A short group name for the file icon and badge. */
export function bizBoxFileKind(filename: string, mime = ""): string {
  const lower = filename.toLowerCase();
  const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".") + 1) : "";
  if (ext === "pdf" || mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/") || ["mp4", "mov", "webm", "m4v"].includes(ext)) return "video";
  if (mime.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) return "image";
  if (mime.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a"].includes(ext)) return "audio";
  if (["doc", "docx", "txt", "md", "rtf", "odt"].includes(ext)) return "doc";
  if (["xls", "xlsx", "csv", "ods"].includes(ext)) return "sheet";
  return "other";
}

export async function storeBizBoxFile(
  buffer: Buffer,
  filename: string,
  mimeType: string,
  metadata: Record<string, string> = {}
): Promise<string> {
  await dbConnect();
  const grid = bucket();
  const id = new mongoose.mongo.ObjectId();
  await new Promise<void>((resolve, reject) => {
    const upload = grid.openUploadStreamWithId(id, cleanFilename(filename), {
      metadata,
      contentType: mimeType || "application/octet-stream",
    });
    upload.on("error", reject);
    upload.on("finish", () => resolve());
    upload.end(buffer);
  });
  return id.toHexString();
}

export async function deleteBizBoxFile(gridId: unknown): Promise<void> {
  await dbConnect();
  try {
    const oid = new mongoose.mongo.ObjectId(String(gridId));
    await bucket().delete(oid);
  } catch {
    /* already gone */
  }
}

/**
 * Opens a file stream. `range` is in bytes with an exclusive end offset, which
 * is what GridFS expects. Omit it to read the whole file.
 */
export async function openBizBoxFileStream(
  gridId: unknown,
  range?: { start: number; end: number }
): Promise<Readable> {
  await dbConnect();
  const oid = new mongoose.mongo.ObjectId(String(gridId));
  return bucket().openDownloadStream(oid, range) as unknown as Readable;
}
