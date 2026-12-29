import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp } from "@/lib/licensing/models";
import { appView, countsForApps, readJsonBody } from "@/lib/licensing/server";
import { MarketplaceProduct } from "@/lib/marketplace/models";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: "App not found." }, { status: 404 });
  }

  try {
    const body = await readJsonBody(request);
    if (!body || typeof body.marketplaceProductId !== "string") {
      return NextResponse.json(
        { error: "Send a marketplaceProductId. Use an empty value to unlink." },
        { status: 400 }
      );
    }

    const productId = body.marketplaceProductId.trim();
    if (productId.length > 80) {
      return NextResponse.json({ error: "Product id is too long." }, { status: 400 });
    }

    await dbConnect();
    const app = await LicenseApp.findById(id).lean();
    if (!app) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    let productTitle = "";
    if (productId) {
      if (!isValidObjectId(productId)) {
        return NextResponse.json({ error: "Choose a valid marketplace product." }, { status: 400 });
      }
      const product = await MarketplaceProduct.findOne({ _id: productId, deletedAt: null })
        .select("title productType")
        .lean();
      if (!product) {
        return NextResponse.json({ error: "Marketplace product not found." }, { status: 404 });
      }
      if (product.productType === "bundle") {
        return NextResponse.json(
          { error: "Link a software product directly, not a bundle." },
          { status: 400 }
        );
      }
      productTitle = product.title;
      await LicenseApp.updateMany(
        { marketplaceProductId: productId, _id: { $ne: id } },
        { $set: { marketplaceProductId: "" } }
      );
    }

    const updated = await LicenseApp.findByIdAndUpdate(
      id,
      { $set: { marketplaceProductId: productId } },
      { new: true }
    ).lean();
    if (!updated) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    const counts = await countsForApps(String(updated.userId), [id]);
    return NextResponse.json({
      app: appView(updated, counts.get(id) ?? { licenseCount: 0, activationCount: 0 }),
      productTitle,
    });
  } catch (error) {
    console.error("[admin/licensing/app PATCH]", error);
    return NextResponse.json({ error: "Could not update the app." }, { status: 500 });
  }
}
