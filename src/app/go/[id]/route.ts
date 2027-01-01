import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongodb";
import { Affiliate } from "@/lib/models";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  try {
    await dbConnect();
    const affiliate = await Affiliate.findById(id).lean();

    if (affiliate?.url) {
      await Affiliate.updateOne({ _id: id }, { $inc: { clicks: 1 } });
      return NextResponse.redirect(affiliate.url, {
        status: 302,
        headers: { "X-Robots-Tag": "noindex, nofollow" },
      });
    }
  } catch {
    // Fall through to the homepage if the link cannot be resolved.
  }

  return NextResponse.redirect(new URL("/", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"));
}
