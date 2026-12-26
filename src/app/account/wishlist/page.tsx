import { redirect } from "next/navigation";
import WishlistGrid from "@/components/marketplace/WishlistGrid";
import { getCurrentUser } from "@/lib/auth";
import { getOwnedProductIds, getWishlistIds } from "@/lib/marketplace/commerce";
import { getPublicProductsByIds } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wishlist" };

export default async function AccountWishlistPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/wishlist");
  const ids = await getWishlistIds();
  const [products, ownedIds] = await Promise.all([getPublicProductsByIds(ids), getOwnedProductIds(user.id, user.email)]);
  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">Wishlist</h1>
      <p className="mt-1 mb-5 text-sm text-slate-500">Products you saved. Tap the heart again to remove one.</p>
      <WishlistGrid products={products} initialIds={ids} ownedIds={ownedIds} />
    </div>
  );
}
