import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { PageImage } from "@/lib/models";

export const dynamic = "force-dynamic";

const MAX_BYTES = 6 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
]);

/** Browsers send the declared type; verify the bytes actually match it. */
function matchesSignature(type: string, bytes: Buffer): boolean {
  switch (type) {
    case "image/png":
      return bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    case "image/jpeg":
      return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/gif": {
      const header = bytes.subarray(0, 6).toString("ascii");
      return header === "GIF87a" || header === "GIF89a";
    }
    case "image/webp":
      return (
        bytes.length > 12 &&
        bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
        bytes.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "image/avif": {
      if (bytes.length < 12 || bytes.subarray(4, 8).toString("ascii") !== "ftyp") return false;
      const brand = bytes.subarray(8, 12).toString("ascii");
      return brand === "avif" || brand === "avis";
    }
    default:
      return false;
  }
}

function safeFileName(value: string): string {
  return (
    value
      .replace(/[^\w.\- ]+/g, "")
      .trim()
      .slice(0, 120) || "image"
  );
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose an image file to upload." }, { status: 400 });
    }
    if (file.size === 0) {
      return NextResponse.json({ error: "That file is empty." }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Images must be 6 MB or smaller." }, { status: 413 });
    }

    const declared = (file.type || "").toLowerCase();
    const contentType = declared === "image/jpg" ? "image/jpeg" : declared;

    if (!ALLOWED_TYPES.has(contentType)) {
      return NextResponse.json(
        { error: "Use a PNG, JPEG, WebP, GIF or AVIF image." },
        { status: 415 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (!matchesSignature(contentType, bytes)) {
      return NextResponse.json(
        { error: "That file does not look like a valid image of that type." },
        { status: 415 }
      );
    }

    await dbConnect();
    const doc = await PageImage.create({
      fileName: safeFileName(file.name || "image"),
      contentType,
      size: bytes.length,
      data: bytes,
    });

    return NextResponse.json(
      {
        url: `/api/page-images/${doc._id}`,
        image: {
          id: String(doc._id),
          fileName: doc.fileName,
          contentType: doc.contentType,
          size: doc.size,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[admin/pages/images POST]", error);
    return NextResponse.json({ error: "Could not upload the image." }, { status: 500 });
  }
}
