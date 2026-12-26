import type { Metadata } from "next";
import CatalogView from "@/components/marketplace/CatalogView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Free downloads",
  description: "Free digital products and resources. Download at no cost.",
  alternates: { canonical: "/marketplace/free" },
};

export default async function MarketplaceFreePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return (
    <CatalogView
      basePath="/marketplace/free"
      searchParams={sp}
      heading="Free downloads"
      intro="Free products cost nothing. Place a zero-value order and your files are available right away."
      preset={{ price: "free", sort: "popular" }}
      crumbs={[{ label: "Free" }]}
    />
  );
}
