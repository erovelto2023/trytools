import mongoose from "mongoose";
import type { Readable } from "node:stream";
import { dbConnect } from "@/lib/mongodb";

/**
 * Private product file storage backed by MongoDB GridFS.
 * Files are never served from a public path. The only way out is the
 * signed, expiring download route, which checks purchase access first.
 */

const BUCKET_NAME = "marketplaceFiles";

/** File extensions the marketplace accepts for private product files. */
export const PRIVATE_FILE_EXTENSIONS = [
  "pdf", "epub", "mobi", "zip", "rar", "7z",
  "doc", "docx", "xls", "xlsx", "csv", "ppt", "pptx", "txt", "md", "json",
  "png", "jpg", "jpeg", "webp", "gif", "svg", "psd", "ai", "eps",
  "mp3", "wav", "ogg", "m4a", "mp4", "mov", "webm",
  "exe", "msi", "dmg", "apk", "fig", "sketch",
] as const;

export function fileExtension(filename: string): string {
  const clean = String(filename ?? "").trim().toLowerCase();
  const dot = clean.lastIndexOf(".");
  if (dot < 0 || dot === clean.length - 1) return "";
  return clean.slice(dot + 1).replace(/[^a-z0-9]/g, "").slice(0, 12);
}

export function isAllowedProductFile(filename: string): boolean {
  return (PRIVATE_FILE_EXTENSIONS as readonly string[]).includes(fileExtension(filename));
}

/** Safe display / download filename (no path parts or control characters). */
export function cleanFilename(filename: string): string {
  const base = String(filename ?? "").replace(/[\\/]/g, "_").replace(/[\u0000-\u001f\u007f"]/g, "").trim();
  return (base || "download").slice(0, 200);
}

function bucket(): mongoose.mongo.GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) throw new Error("Database is not connected");
  return new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET_NAME });
}

export async function storePrivateFile(buffer: Buffer, filename: string, mimeType: string, metadata: Record<string, string> = {}): Promise<mongoose.Types.ObjectId> {
  await dbConnect();
  const grid = bucket();
  const id = new mongoose.mongo.ObjectId() as unknown as mongoose.Types.ObjectId;
  await new Promise<void>((resolve, reject) => {
    const upload = grid.openUploadStreamWithId(id as unknown as mongoose.mongo.ObjectId, cleanFilename(filename), {
      metadata,
      contentType: mimeType || "application/octet-stream",
    });
    upload.on("error", reject);
    upload.on("finish", () => resolve());
    upload.end(buffer);
  });
  return id;
}

export async function deleteStoredFile(gridId: unknown): Promise<void> {
  await dbConnect();
  try {
    const oid = new mongoose.mongo.ObjectId(String(gridId));
    await bucket().delete(oid);
  } catch {
    /* already gone */
  }
}

export async function openStoredFileStream(gridId: unknown): Promise<Readable> {
  await dbConnect();
  const oid = new mongoose.mongo.ObjectId(String(gridId));
  return bucket().openDownloadStream(oid) as unknown as Readable;
}

/** Turns a Node readable stream into a Web stream for a Route Handler response. */
export function toWebStream(stream: Readable): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on("data", (chunk: Buffer | Uint8Array) => {
        controller.enqueue(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
      });
      stream.on("end", () => {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
      stream.on("error", (error) => {
        try {
          controller.error(error);
        } catch {
          /* already closed */
        }
      });
    },
    cancel() {
      stream.destroy();
    },
  });
}
