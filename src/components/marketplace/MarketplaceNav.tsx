"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Heart, Search, ShoppingBag, Store, UserRound } from "lucide-react";
import { CART_EVENT, WISHLIST_EVENT } from "@/lib/marketplace/client";
import { formatMoney } from "@/lib/marketplace/core";

const LINKS = [
  { href: "/marketplace", label: "Home", exact: true },
  { href: "/marketplace/all", label: "All products", exact: false },
  { href: "/marketplace/new", label: "New arrivals", exact: false },
  { href: "/marketplace/popular", label: "Popular", exact: false },
  { href: "/marketplace/free", label: "Free", exact: false },
  { href: "/marketplace/bundles", label: "Bundles", exact: false },
];

type Suggestion = {
  products: { title: string; slug: string; image: string; priceCents: number; currency: string }[];
  categories: { name: string; slug: string }[];
};

export default function MarketplaceNav({ storeName = "TryTools Marketplace" }: { storeName?: string }) {
  const router = useRouter();
  const [cartCount, setCartCount] = useState(0);
  const [wishCount, setWishCount] = useState(0);
  const [query, setQuery] = useState("");
  const [suggest, setSuggest] = useState<Suggestion | null>(null);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/marketplace/cart")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data && typeof data.count === "number") setCartCount(data.count);
      })
      .catch(() => {});
    fetch("/api/marketplace/wishlist")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data && Array.isArray(data.ids)) setWishCount(data.ids.length);
      })
      .catch(() => {});
    const onCart = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (typeof detail === "number") setCartCount(detail);
      else {
        fetch("/api/marketplace/cart")
          .then((res) => res.json())
          .then((data) => {
            if (typeof data?.count === "number") setCartCount(data.count);
          })
          .catch(() => {});
      }
    };
    const onWish = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (Array.isArray(detail)) setWishCount(detail.length);
    };
    window.addEventListener(CART_EVENT, onCart);
    window.addEventListener(WISHLIST_EVENT, onWish);
    const onClick = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => {
      alive = false;
      window.removeEventListener(CART_EVENT, onCart);
      window.removeEventListener(WISHLIST_EVENT, onWish);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggest(null);
      return;
    }
    const timer = window.setTimeout(() => {
      fetch(`/api/marketplace/search/suggest?q=${encodeURIComponent(q)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) setSuggest(data as Suggestion);
        })
        .catch(() => {});
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const q = query.trim();
    setOpen(false);
    router.push(q ? `/marketplace/search?q=${encodeURIComponent(q)}` : "/marketplace/all");
  }

  const hasSuggestions = Boolean(suggest && (suggest.products.length || suggest.categories.length));

  return (
    <div className="sticky top-16 z-30 border-b border-slate-200/60 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
          <Link href="/marketplace" className="mkt-heading flex shrink-0 items-center gap-2 text-sm font-bold text-slate-900">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-[#0077c8] via-[#2563eb] to-[#6d28d9] text-white">
              <Store className="h-3.5 w-3.5" />
            </span>
            <span className="hidden sm:inline">{storeName}</span>
            <span className="sm:hidden">Marketplace</span>
          </Link>

          <nav aria-label="Marketplace" className="mkt-scroll order-3 flex w-full items-center gap-1 overflow-x-auto pb-0.5 text-[13px] font-medium md:order-none md:w-auto">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="shrink-0 rounded-full px-3 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
                {link.label}
              </Link>
            ))}
          </nav>

          <div ref={boxRef} className="relative order-2 ml-auto w-full min-w-0 sm:w-64 md:order-none md:ml-auto lg:w-80">
            <form onSubmit={submitSearch} role="search" className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                placeholder="Search digital products…"
                aria-label="Search digital products"
                className="field !rounded-full !py-2 !pl-9 text-[13px]"
              />
            </form>
            {open && query.trim().length >= 2 && hasSuggestions && (
              <div className="absolute top-full right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/20">
                {suggest!.categories.length > 0 && (
                  <div className="border-b border-slate-100 p-1.5">
                    <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Categories</p>
                    {suggest!.categories.map((cat) => (
                      <Link
                        key={cat.slug}
                        href={`/marketplace/category/${cat.slug}`}
                        onClick={() => setOpen(false)}
                        className="block rounded-lg px-2.5 py-1.5 text-[13px] text-slate-700 hover:bg-slate-50"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                )}
                {suggest!.products.length > 0 && (
                  <div className="p-1.5">
                    <p className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">Products</p>
                    {suggest!.products.map((product) => (
                      <Link
                        key={product.slug}
                        href={`/marketplace/product/${product.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-50"
                      >
                        {product.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.image} alt="" className="h-8 w-8 shrink-0 rounded-md object-cover" />
                        ) : (
                          <span className="h-8 w-8 shrink-0 rounded-md bg-slate-100" />
                        )}
                        <span className="min-w-0 flex-1 truncate text-[13px] text-slate-800">{product.title}</span>
                        <span className="shrink-0 text-[12px] font-semibold text-slate-600">{product.priceCents === 0 ? "Free" : formatMoney(product.priceCents, product.currency)}</span>
                      </Link>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setOpen(false);
                    router.push(`/marketplace/search?q=${encodeURIComponent(query.trim())}`);
                  }}
                  className="block w-full border-t border-slate-100 px-3 py-2 text-left text-[12px] font-medium text-brand-600 hover:bg-slate-50"
                >
                  See all results for “{query.trim()}”
                </button>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Link href="/marketplace/wishlist" aria-label={`Wishlist (${wishCount})`} className="relative grid h-9 w-9 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              <Heart className="h-4 w-4" />
              {wishCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{wishCount}</span>
              )}
            </Link>
            <Link href="/marketplace/cart" aria-label={`Cart (${cartCount})`} className="relative grid h-9 w-9 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              <ShoppingBag className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-blue-600 px-1 text-[9px] font-bold text-white">{cartCount}</span>
              )}
            </Link>
            <Link href="/account/marketplace" aria-label="My marketplace account" className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
              <UserRound className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
