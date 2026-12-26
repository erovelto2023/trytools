import type { Metadata } from "next";
import Link from "next/link";
import WishlistGrid from "@/components/marketplace/WishlistGrid";
import { getCurrentUser } from "@/lib/auth";
import { getOwnedProductIds, getWishlistIds } from "@/lib/marketplace/commerce";
import { getPublicProductsByIds } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false, follow: true } };

export default async function MarketplaceWishlistPage() {
  const ids = await getWishlistIds();
  const user = await getCurrentUser();
  const [products, ownedIds] = await Promise.all([getPublicProductsByIds(ids), user ? getOwnedProductIds(user.id, user.email) : Promise.resolve<string[]>([])]);
  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
      <nav aria-label="Breadcrumb" className="mb-3 text-[12px] text-slate-500">
        <Link href="/marketplace" className="hover:text-slate-900">
          Marketplace
        </Link>
        <span className="mx-1">/</span>
        <span className="text-slate-700">Wishlist</span>
      </nav>
      <h1 className="mkt-heading text-3xl font-bold text-slate-900 sm:text-4xl">Your wishlist</h1>
      <p className="mt-1 mb-6 text-sm text-slate-500">Saved products stay here on this browser. Sign in and they follow your account.</p>
      <WishlistGrid products={products} initialIds={ids} ownedIds={ownedIds} />
    </div>
  );
}
