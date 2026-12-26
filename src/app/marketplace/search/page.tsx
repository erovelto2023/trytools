import type { Metadata } from "next";
import CatalogView from "@/components/marketplace/CatalogView";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const q = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  return {
    title: q ? `Search: ${q}` : "Search products",
    description: "Search digital products across names, descriptions, categories, tags and creators.",
    robots: { index: false, follow: true },
  };
}

export default async function MarketplaceSearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.q) ? sp.q[0] : sp.q;
  const q = String(raw ?? "").trim().slice(0, 100);
  return (
    <CatalogView
      basePath="/marketplace/search"
      searchParams={sp}
      heading={q ? `Results for “${q}”` : "Search the marketplace"}
      intro="Search by product name, description, category, tags, keywords, creator or product type. Typos are tolerated when there are no exact matches."
      crumbs={[{ label: "Search" }]}
    />
  );
}
