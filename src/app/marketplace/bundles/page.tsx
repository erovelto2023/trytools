import type { Metadata } from "next";
import CatalogView from "@/components/marketplace/CatalogView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Bundles",
  description: "Product bundles: several digital products in one purchase at a lower price.",
  alternates: { canonical: "/marketplace/bundles" },
};

export default async function MarketplaceBundlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <CatalogView
      basePath="/marketplace/bundles"
      searchParams={sp}
      heading="Product bundles"
      intro="Get several products together for less. Every included product appears in your account after purchase."
      preset={{ type: "bundle", sort: "popular" }}
      crumbs={[{ label: "Bundles" }]}
    />
  );
}
