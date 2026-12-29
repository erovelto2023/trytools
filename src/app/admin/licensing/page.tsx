import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Types } from "mongoose";
import AdminLicenseManager from "@/components/admin/AdminLicenseManager";
import { dbConnect } from "@/lib/mongodb";
import { License, LicenseApp } from "@/lib/licensing/models";
import { appView, licenseView } from "@/lib/licensing/server";
import { MarketplaceProduct } from "@/lib/marketplace/models";
import { User } from "@/lib/models";
import type {
  AdminLicenseAppView,
  AdminLicenseView,
  AdminLicensingData,
  MarketplaceProductOption,
} from "@/lib/licensing/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Software licensing" };

type AnyDoc = Record<string, any>;

export default async function AdminLicensingPage() {
  await dbConnect();
  const now = new Date();

  const [appDocs, licenseDocs, productDocs, countRows] = await Promise.all([
    LicenseApp.find().sort({ createdAt: -1 }).limit(200).lean() as Promise<AnyDoc[]>,
    License.find().sort({ createdAt: -1 }).limit(500).lean() as Promise<AnyDoc[]>,
    MarketplaceProduct.find({ deletedAt: null, productType: { $ne: "bundle" } })
      .select("title slug productType status")
      .sort({ createdAt: -1 })
      .limit(300)
      .lean() as Promise<AnyDoc[]>,
    License.aggregate<{ _id: string; licenseCount: number; activationCount: number }>([
      {
        $group: {
          _id: "$appId",
          licenseCount: { $sum: 1 },
          activationCount: { $sum: { $size: { $ifNull: ["$activations", []] } } },
        },
      },
    ]),
  ]);

  const userIds = [
    ...new Set(
      [
        ...appDocs.map((app) => String(app.userId ?? "")),
        ...licenseDocs.map((license) => String(license.buyerUserId ?? "")),
      ].filter((id) => id && Types.ObjectId.isValid(id))
    ),
  ];
  const userDocs = (await User.find({ _id: { $in: userIds } })
    .select("name email")
    .lean()) as unknown as AnyDoc[];
  const userById = new Map(
    userDocs.map((user) => [String(user._id), { name: String(user.name ?? ""), email: String(user.email ?? "") }])
  );

  const products: MarketplaceProductOption[] = productDocs.map((product) => ({
    id: String(product._id),
    title: String(product.title ?? "Product"),
    slug: String(product.slug ?? ""),
    productType: String(product.productType ?? ""),
    status: String(product.status ?? ""),
  }));
  const productById = new Map(products.map((product) => [product.id, product]));

  const countById = new Map(countRows.map((row) => [String(row._id), row]));
  const appNameById = new Map(appDocs.map((app) => [String(app._id), String(app.name ?? "App")]));

  const apps: AdminLicenseAppView[] = appDocs.map((doc) => {
    const id = String(doc._id);
    const owner = userById.get(String(doc.userId ?? ""));
    const counts = countById.get(id);
    const product = productById.get(String(doc.marketplaceProductId ?? ""));
    const base = appView(doc as never, {
      licenseCount: counts?.licenseCount ?? 0,
      activationCount: counts?.activationCount ?? 0,
    });
    return {
      ...base,
      ownerName: owner?.name ?? "",
      ownerEmail: owner?.email ?? "",
      linkedProductTitle: product?.title ?? "",
      linkedProductSlug: product?.slug ?? "",
      linkedProductType: product?.productType ?? "",
    };
  });

  const licenses: AdminLicenseView[] = licenseDocs.map((doc) => ({
    ...licenseView(doc as never, now),
    appName: appNameById.get(String(doc.appId ?? "")) ?? "Deleted app",
  }));

  const data: AdminLicensingData = { apps, licenses, products };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Admin</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Software licensing
          </h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
            Link marketplace software products to license apps. When a buyer pays, a license key is
            issued, sent by email and added to their account. Manage every user, key and device here.
          </p>
        </div>
        <Link href="/tools/license-manager" className="btn-secondary !px-4 !py-2 text-[13px]">
          <ExternalLink className="h-4 w-4" /> Open license tool
        </Link>
      </div>
      <AdminLicenseManager initial={data} />
    </div>
  );
}
