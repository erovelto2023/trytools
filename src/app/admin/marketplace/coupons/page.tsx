import CouponManager from "@/components/admin/marketplace/CouponManager";
import { listCoupons } from "@/lib/marketplace/commerce";
import { flattenCategoryTree, listAdminProducts, listCategoryViews } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  const [coupons, productsPage, tree] = await Promise.all([listCoupons(), listAdminProducts({ limit: 200 }), listCategoryViews()]);
  const products = productsPage.items.map((item) => ({ id: item.id, title: item.title }));
  const categories = flattenCategoryTree(tree).map((cat) => ({ id: cat.id, name: cat.order > 0 ? `${"– ".repeat(cat.order)}${cat.name}` : cat.name }));
  return <CouponManager coupons={coupons} products={products} categories={categories} />;
}
