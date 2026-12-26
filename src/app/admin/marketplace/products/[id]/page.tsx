import { notFound } from "next/navigation";
import ProductEditor from "@/components/admin/marketplace/ProductEditor";
import { bundleCandidateOptions, flattenCategoryTree, getAdminProduct, listCategoryViews, listSalesTemplates } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export default async function AdminEditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await getAdminProduct(id);
  if (!product) notFound();
  const [tree, bundleOptions, templates] = await Promise.all([listCategoryViews(), bundleCandidateOptions(id), listSalesTemplates()]);
  const categories = flattenCategoryTree(tree).map((cat) => ({ id: cat.id, name: cat.name, depth: cat.order }));
  return <ProductEditor key={product.id} initial={product} categories={categories} bundleOptions={bundleOptions} initialTemplates={templates} />;
}
