import ProductEditor from "@/components/admin/marketplace/ProductEditor";
import { isProductType } from "@/lib/marketplace/core";
import { bundleCandidateOptions, flattenCategoryTree, listCategoryViews, listSalesTemplates, newProductDefaults } from "@/lib/marketplace/data";
import { getSettings } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export default async function AdminNewProductPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const type = Array.isArray(sp.type) ? sp.type[0] : sp.type;
  const [settings, tree, bundleOptions, templates] = await Promise.all([getSettings(), listCategoryViews(), bundleCandidateOptions(), listSalesTemplates()]);
  const initial = newProductDefaults(settings, tree);
  if (isProductType(type)) initial.productType = type;
  const categories = flattenCategoryTree(tree).map((cat) => ({ id: cat.id, name: cat.name, depth: cat.order }));
  return <ProductEditor initial={initial} categories={categories} bundleOptions={bundleOptions} initialTemplates={templates} />;
}
