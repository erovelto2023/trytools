"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { WISHLIST_EVENT } from "@/lib/marketplace/client";
import type { PublicProduct } from "@/lib/marketplace/types";
import ProductCard from "./ProductCard";

export default function WishlistGrid({ products, initialIds, ownedIds = [] }: { products: PublicProduct[]; initialIds: string[]; ownedIds?: string[] }) {
  const [ids, setIds] = useState<string[]>(initialIds);

  useEffect(() => {
    const onWish = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (Array.isArray(detail)) setIds(detail.map(String));
    };
    window.addEventListener(WISHLIST_EVENT, onWish);
    return () => window.removeEventListener(WISHLIST_EVENT, onWish);
  }, []);

  const items = products.filter((product) => ids.includes(product.id));
  if (!items.length) {
    return (
      <div className="mkt-card p-10 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-400/10 text-rose-400">
          <Heart className="h-5 w-5" />
        </span>
        <h2 className="mkt-heading mt-3 text-lg font-semibold text-slate-900">Your wishlist is empty</h2>
        <p className="mt-1 text-sm text-slate-500">Tap the heart on any product to save it here for later.</p>
        <Link href="/marketplace/all" className="btn-primary mt-4">
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((product) => (
        <ProductCard key={product.id} product={product} wishlisted owned={ownedIds.includes(product.id)} />
      ))}
    </div>
  );
}
