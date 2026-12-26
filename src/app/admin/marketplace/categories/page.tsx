import CategoryManager from "@/components/admin/marketplace/CategoryManager";
import { flattenCategoryTree, listCategoryViews } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const tree = await listCategoryViews();
  const flat = flattenCategoryTree(tree).map((cat) => ({ id: cat.id, name: cat.name, depth: cat.order }));
  return <CategoryManager tree={tree} flat={flat} />;
}
