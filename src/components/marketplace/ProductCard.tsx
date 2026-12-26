import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { discountPercent, formatMoney } from "@/lib/marketplace/core";
import type { PublicProduct } from "@/lib/marketplace/types";
import Stars from "./Stars";
import WishlistButton from "./WishlistButton";

/** Storefront product card. Server and client safe. */
export default function ProductCard({
  product,
  wishlisted = false,
  owned = false,
}: {
  product: PublicProduct;
  wishlisted?: boolean;
  owned?: boolean;
}) {
  const percent = discountPercent(product.priceCents, product.salePriceCents);
  const categoryLine = product.categoryNames[0] || product.typeLabel;
  return (
    <article className="mkt-card mkt-card-hover group relative flex h-full flex-col overflow-hidden">
      <Link href={`/marketplace/product/${product.slug}`} className="relative block aspect-[16/10] overflow-hidden bg-slate-100" tabIndex={-1} aria-hidden="true">
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.image}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="mkt-hero grid h-full w-full place-items-center">
            <span className="mkt-heading px-4 text-center text-lg font-semibold text-white/85">{product.title}</span>
          </div>
        )}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {product.featured && <span className="rounded-full bg-[#ffb547] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#1a1300] uppercase">Featured</span>}
          {product.bestseller && !product.featured && <span className="rounded-full bg-[#7c3aed] px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">Bestseller</span>}
          {percent > 0 && <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">-{percent}%</span>}
          {product.free && percent === 0 && <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">Free</span>}
        </div>
      </Link>

      <div className="absolute top-3 right-3 z-10">
        <WishlistButton productId={product.id} initialSaved={wishlisted} />
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="truncate text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{categoryLine}</p>
        <h3 className="mkt-heading mt-1 line-clamp-2 text-[15px] leading-snug font-semibold text-slate-900">
          <Link href={`/marketplace/product/${product.slug}`} className="hover:text-brand-600">
            {product.title}
          </Link>
        </h3>
        {product.shortDescription && <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-5 text-slate-500">{product.shortDescription}</p>}

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {product.ratingCount > 0 ? <Stars rating={product.rating} count={product.ratingCount} /> : <span className="text-[11px] text-slate-500">{product.typeLabel}</span>}
          {product.isNew && <span className="mkt-chip">New</span>}
          {owned && (
            <span className="mkt-chip !border-emerald-400/30 !bg-emerald-400/10 !text-emerald-400">
              <CheckCircle2 className="h-3 w-3" /> Owned
            </span>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-3.5">
          <div className="flex items-baseline gap-1.5">
            <span className="mkt-heading text-lg font-bold text-slate-900">{product.free ? "Free" : formatMoney(product.finalPriceCents, product.currency)}</span>
            {percent > 0 && <span className="text-[12px] text-slate-400 line-through">{formatMoney(product.priceCents, product.currency)}</span>}
          </div>
          <Link href={`/marketplace/product/${product.slug}`} className="btn-primary !px-3.5 !py-1.5 text-[12px]">
            View
          </Link>
        </div>
      </div>
    </article>
  );
}
