import type { Metadata } from "next";
import Link from "next/link";
import CartClient from "@/components/marketplace/CartClient";
import { getCartView } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Shopping cart", robots: { index: false, follow: true } };

export default async function MarketplaceCartPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const cart = await getCartView();
  const cancelled = sp.cancelled === "1";
  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <nav aria-label="Breadcrumb" className="mb-3 text-[12px] text-slate-500">
        <Link href="/marketplace" className="hover:text-slate-900">
          Marketplace
        </Link>
        <span className="mx-1">/</span>
        <span className="text-slate-700">Cart</span>
      </nav>
      <h1 className="mkt-heading mb-6 text-3xl font-bold text-slate-900 sm:text-4xl">Shopping cart</h1>
      <CartClient initial={cart} cancelled={cancelled} />
    </div>
  );
}
