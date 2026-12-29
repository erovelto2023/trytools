import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { licenseView } from "@/lib/licensing/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const STATUSES = ["active", "expired", "revoked", "suspended"];

type AppRow = { _id: unknown; name?: string; productId?: string };
type LeanDoc = Parameters<typeof licenseView>[0];

function csvCell(value: unknown): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const params = new URL(request.url).searchParams;
    const appId = (params.get("appId") ?? "").trim();
    const status = (params.get("status") ?? "").trim();
    const format = (params.get("format") ?? "csv").trim().toLowerCase();

    if (appId && !isValidObjectId(appId)) {
      return NextResponse.json({ error: "Choose a valid app." }, { status: 400 });
    }
    if (status && !STATUSES.includes(status)) {
      return NextResponse.json({ error: "Choose a valid license status." }, { status: 400 });
    }

    await dbConnect();
    const now = new Date();
    const appDocs = (await LicenseApp.find().select("name productId").lean()) as unknown as AppRow[];
    const appById = new Map(appDocs.map((app) => [String(app._id), app]));

    const filter: Record<string, unknown> = {};
    if (appId) filter.appId = appId;

    const docs = (await License.find(filter)
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean()) as unknown as LeanDoc[];

    let rows = docs.map((doc) => {
      const view = licenseView(doc, now);
      const app = appById.get(view.appId);
      return {
        ...view,
        appName: String(app?.name ?? "Deleted app"),
        productId: String(app?.productId ?? ""),
      };
    });
    if (status) rows = rows.filter((row) => row.status === status);

    if (format !== "csv") {
      return NextResponse.json({ licenses: rows });
    }

    const header = [
      "key",
      "app",
      "productId",
      "plan",
      "status",
      "source",
      "isTrial",
      "trialConverted",
      "versionLimit",
      "features",
      "customerName",
      "customerEmail",
      "maxDevices",
      "devicesUsed",
      "expiresAt",
      "subscriptionStatus",
      "subscriptionInterval",
      "subscriptionPriceCents",
      "subscriptionCurrency",
      "subscriptionRenewsAt",
      "orderNumber",
      "notes",
      "createdAt",
    ];

    const lines = [header.map(csvCell).join(",")];
    for (const row of rows) {
      lines.push(
        [
          row.key,
          row.appName,
          row.productId,
          row.plan,
          row.status,
          row.source,
          row.isTrial ? "yes" : "no",
          row.trialConvertedAt ? "yes" : "no",
          row.versionLimit,
          row.features.join("|"),
          row.customerName,
          row.customerEmail,
          row.maxDevices,
          row.activationsUsed,
          row.expiresAt ?? "",
          row.subscription?.status ?? "",
          row.subscription?.interval ?? "",
          row.subscription ? row.subscription.priceCents : "",
          row.subscription?.currency ?? "",
          row.subscription?.renewsAt ?? "",
          row.orderNumber,
          row.notes,
          row.createdAt,
        ]
          .map(csvCell)
          .join(",")
      );
    }

    const filename = `licensing-licenses-${now.toISOString().slice(0, 10)}.csv`;
    return new NextResponse(lines.join("\r\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[admin/licensing/licenses export GET]", error);
    return NextResponse.json({ error: "Could not export license keys." }, { status: 500 });
  }
}
