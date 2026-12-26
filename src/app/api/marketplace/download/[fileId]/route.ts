import { NextResponse } from "next/server";
import { clientIp } from "@/lib/marketplace/api";
import { resolveDownload } from "@/lib/marketplace/commerce";
import { toWebStream } from "@/lib/marketplace/files";
import { overLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Private file delivery. The URL must carry a valid, unexpired HMAC signature
 * for the access record. Every successful download is logged and counted
 * against the product's download limit.
 */
export async function GET(req: Request, ctx: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await ctx.params;
  if (overLimit(`mkt-download:${clientIp(req)}`, 60, 60_000)) {
    return NextResponse.json({ error: "Too many download requests. Please wait a moment." }, { status: 429 });
  }
  const url = new URL(req.url);
  const accessId = url.searchParams.get("access") ?? "";
  const exp = url.searchParams.get("exp") ?? "";
  const sig = url.searchParams.get("sig") ?? "";
  const result = await resolveDownload({
    fileId,
    accessId,
    exp,
    sig,
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent") ?? "",
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "no-store" } });
  }
  const asciiName = result.filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_").slice(0, 180) || "download";
  const headers = new Headers({
    "Content-Type": result.mimeType || "application/octet-stream",
    "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(result.filename)}`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  if (result.size > 0) headers.set("Content-Length", String(result.size));
  return new NextResponse(toWebStream(result.stream) as unknown as BodyInit, { status: 200, headers });
}
