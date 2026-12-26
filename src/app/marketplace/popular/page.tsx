import type { Metadata } from "next";
import CatalogView from "@/components/marketplace/CatalogView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Popular products",
  description: "The most popular digital products, ranked by real sales and views.",
  alternates: { canonical: "/marketplace/popular" },
};

export default async function MarketplacePopularPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <CatalogView
      basePath="/marketplace/popular"
      searchParams={sp}
      heading="Popular products"
      intro="Ranked by sales and views, so the list reflects real customer activity."
      preset={{ sort: "popular" }}
      crumbs={[{ label: "Popular" }]}
    />
  );
}
