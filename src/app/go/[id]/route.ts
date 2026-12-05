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
      return NextResponse.redirect(affiliate.url, 302);
    }
  } catch {
    // Fall through to the homepage if the link cannot be resolved.
  }

  return NextResponse.redirect(new URL("/", process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"));
}
