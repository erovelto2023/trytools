import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp } from "@/lib/licensing/models";
import { parseAppPatch } from "@/lib/licensing/rules";
import { logLicenseEvent } from "@/lib/licensing/events";
import { dispatchLicenseWebhooks } from "@/lib/licensing/webhooks";
import {
  appView,
  countsForApps,
  ensureAppProductId,
  readJsonBody,
} from "@/lib/licensing/server";
import { MarketplaceProduct } from "@/lib/marketplace/models";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

/** Updates app details (name, version, features…) and/or the linked marketplace product. */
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
    if (!body) {
      return NextResponse.json({ error: "Send the app changes as JSON." }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    let productTitle: string | undefined;
    let linkProduct = false;

    if (Object.prototype.hasOwnProperty.call(body, "marketplaceProductId")) {
      if (typeof body.marketplaceProductId !== "string") {
        return NextResponse.json(
          { error: "Send a marketplaceProductId. Use an empty value to unlink." },
          { status: 400 }
        );
      }
      const productId = body.marketplaceProductId.trim();
      if (productId.length > 80) {
        return NextResponse.json({ error: "Product id is too long." }, { status: 400 });
      }
      linkProduct = true;
      updates.marketplaceProductId = productId;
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
      }
    }

    const otherKeys = Object.keys(body).filter((key) => key !== "marketplaceProductId");
    if (otherKeys.length > 0) {
      const patchBody: Record<string, unknown> = {};
      for (const key of otherKeys) patchBody[key] = body[key];
      const parsed = parseAppPatch(patchBody);
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.message }, { status: 400 });
      }
      Object.assign(updates, parsed.value);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Send at least one field to update." }, { status: 400 });
    }

    await dbConnect();
    const existing = await LicenseApp.findById(id).lean();
    if (!existing) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    if (linkProduct && updates.marketplaceProductId) {
      await LicenseApp.updateMany(
        { marketplaceProductId: updates.marketplaceProductId, _id: { $ne: id } },
        { $set: { marketplaceProductId: "" } }
      );
    }

    const updated = await LicenseApp.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true }
    ).lean();
    if (!updated) {
      return NextResponse.json({ error: "App not found." }, { status: 404 });
    }

    await ensureAppProductId(updated);
    await logLicenseEvent({
      type: "app.updated",
      actor: String((admin as { email?: string }).email || admin.id),
      appId: id,
      message: `App “${updated.name}” updated`,
    });
    void dispatchLicenseWebhooks("app.updated", {
      appId: id,
      productId: updated.productId ?? "",
      appName: updated.name,
      version: updated.version,
      marketplaceProductId: updated.marketplaceProductId ?? "",
    });

    const counts = await countsForApps([id]);
    return NextResponse.json({
      app: appView(updated, counts.get(id) ?? { licenseCount: 0, activationCount: 0 }),
      ...(linkProduct ? { productTitle: productTitle ?? "" } : {}),
    });
  } catch (error) {
    console.error("[admin/licensing/app PATCH]", error);
    return NextResponse.json({ error: "Could not update the app." }, { status: 500 });
  }
}
