import { dbConnect } from "@/lib/mongodb";
import { PageImage } from "@/lib/models";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    await dbConnect();
    const doc = await PageImage.findById(id).select("data contentType size").exec();
    if (!doc) return new Response("Not found", { status: 404 });

    return new Response(new Uint8Array(doc.data), {
      headers: {
        "content-type": doc.contentType || "application/octet-stream",
        "content-length": String(doc.data.length),
        "cache-control": "public, max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    // Invalid ids and database outages both read as a missing image.
    return new Response("Not found", { status: 404 });
  }
}
