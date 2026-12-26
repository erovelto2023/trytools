import type { Metadata } from "next";
import CatalogView from "@/components/marketplace/CatalogView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New arrivals",
  description: "Recently published digital products in the TryTools Marketplace.",
  alternates: { canonical: "/marketplace/new" },
};

export default async function MarketplaceNewPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <CatalogView
      basePath="/marketplace/new"
      searchParams={sp}
      heading="New arrivals"
      intro="Products published in the last 45 days, newest first."
      preset={{ flag: "new", sort: "newest" }}
      crumbs={[{ label: "New arrivals" }]}
    />
  );
}
