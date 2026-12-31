import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isValidBizBoxDay, canOpenBox, isUnlocked } from "@/lib/bizbox/release";
import { getBizBoxFile, getBizBoxSettings } from "@/lib/bizbox/db";
import { openBizBoxFileStream, toWebStream } from "@/lib/bizbox/files";
import { parseByteRange } from "@/lib/bizbox/range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Streams a box resource to an admin or a member whose plan can open the box.
 * Supports HTTP byte ranges so video and audio can play and seek in Safari and
 * on iPhone as well as in desktop browsers.
 */
export async function GET(request: Request, ctx: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await ctx.params;
  const [file, viewer, settings] = await Promise.all([
    getBizBoxFile(fileId),
    getCurrentUser(),
    getBizBoxSettings(),
  ]);
  if (!file || !isValidBizBoxDay(file.day) || file.calendar !== settings.calendar) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const admin = viewer?.role === "admin";
  const viewerLike = viewer
    ? { signedIn: true, plan: viewer.plan, admin }
    : null;
  const canOpen = canOpenBox(viewerLike, settings);
  const unlocked = isUnlocked(file.day, settings);

  if (!canOpen || (!unlocked && !admin)) {
    return NextResponse.json(
      { error: admin ? "This box is not open yet." : "This file is for members only." },
      { status: 403 }
    );
  }

  const size = file.size > 0 ? file.size : 0;
  const range = parseByteRange(request.headers.get("range"), size);

  if (range.kind === "invalid") {
    const headers = new Headers();
    headers.set("Accept-Ranges", "bytes");
    headers.set("Content-Range", `bytes */${size}`);
    headers.set("Cache-Control", "private, no-store");
    return new Response(null, { status: 416, headers });
  }

  try {
    const headers = new Headers();
    headers.set("Content-Type", file.mime || "application/octet-stream");
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "private, no-store");
    const inline = ["pdf", "video", "image", "audio"].includes(file.kind);
    const safeName = file.name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "");
    headers.set(
      "Content-Disposition",
      `${inline ? "inline" : "attachment"}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(file.name)}`
    );

    // Next.js drops Content-Length from App Router responses. The helper header
    // carries the byte count to server.mjs, which sets Content-Length for real so
    // Safari and iPhone can size and seek video.
    if (range.kind === "range") {
      const length = range.end - range.start + 1;
      // GridFS `end` is exclusive, so add one to cover the last requested byte.
      const stream = await openBizBoxFileStream(file.gridId, {
        start: range.start,
        end: range.end + 1,
      });
      headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
      headers.set("Content-Length", String(length));
      headers.set("X-Bizbox-Length", String(length));
      return new Response(toWebStream(stream), { status: 206, headers });
    }

    if (size > 0) {
      headers.set("Content-Length", String(size));
      headers.set("X-Bizbox-Length", String(size));
    }
    const stream = await openBizBoxFileStream(file.gridId);
    return new Response(toWebStream(stream), { status: 200, headers });
  } catch (error) {
    console.error("[bizbox/file]", error);
    return NextResponse.json({ error: "Could not load the file." }, { status: 500 });
  }
}
