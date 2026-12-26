import type { Metadata } from "next";
import CatalogView from "@/components/marketplace/CatalogView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "All products",
  description: "Browse every digital product in the TryTools Marketplace. Search, filter by category, type, price and rating.",
  alternates: { canonical: "/marketplace/all" },
};

export default async function MarketplaceAllPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <CatalogView basePath="/marketplace/all" searchParams={sp} heading="All products" intro="The complete searchable directory of digital products. Use the filters to narrow the list." crumbs={[{ label: "All products" }]} />;
}
