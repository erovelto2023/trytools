import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CatalogView from "@/components/marketplace/CatalogView";
import { getCategoryWithDescendants } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const found = await getCategoryWithDescendants(slug).catch(() => null);
  if (!found) return { title: "Category not found" };
  const cat = found.category;
  const description = cat.seoDescription || cat.description || `Browse ${cat.name} in the TryTools Marketplace.`;
  const url = `/marketplace/category/${cat.slug}`;
  return {
    title: cat.seoTitle || cat.name,
    description,
    alternates: { canonical: url },
    openGraph: { title: cat.seoTitle || cat.name, description, url, images: cat.image ? [{ url: cat.image }] : undefined },
  };
}

export default async function MarketplaceCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const found = await getCategoryWithDescendants(slug);
  if (!found) notFound();
  const cat = found.category;
  return (
    <CatalogView
      basePath={`/marketplace/category/${cat.slug}`}
      searchParams={sp}
      heading={cat.name}
      lockedCategory={{
        slug: cat.slug,
        name: cat.name,
        description: cat.description,
        children: cat.children.map((child) => ({ name: child.name, slug: child.slug })),
      }}
      crumbs={[{ label: "All products", href: "/marketplace/all" }, { label: cat.name }]}
    />
  );
}
