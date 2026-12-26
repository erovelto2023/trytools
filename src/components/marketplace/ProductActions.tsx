"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, ShoppingBag, Zap } from "lucide-react";
import { notifyCart, postJson } from "@/lib/marketplace/client";
import ScalePayEmbed from "./ScalePayEmbed";

export type ActionProduct = {
  id: string;
  slug: string;
  title: string;
  priceCents: number;
  salePriceCents: number | null;
  finalPriceCents: number;
  currency: string;
  free: boolean;
  salesMode: "internal" | "external";
  externalUrl: string;
  externalDeliveryUrl: string;
  /** True when checkout runs on the owner's ScalePay hosted checkout link. */
  scalePay?: boolean;
  /** "embed" shows the ScalePay checkout inline (needs scaleEmbed); "button" opens the link in a new tab. */
  scaleDisplay?: "button" | "embed";
  scaleEmbed?: { campaignId: string; flowId: string; cardId: string } | null;
  typeLabel: string;
};

export default function ProductActions({
  product,
  owned = false,
  size = "md",
}: {
  product: ActionProduct;
  owned?: boolean;
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "cart" | "buy">("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const pad = size === "sm" ? "!px-4 !py-2 text-[13px]" : "";

  if (product.scalePay && product.salesMode === "external" && product.externalUrl && product.scaleDisplay === "embed" && product.scaleEmbed) {
    return (
      <div className="space-y-2">
        <ScalePayEmbed campaignId={product.scaleEmbed.campaignId} flowId={product.scaleEmbed.flowId} cardId={product.scaleEmbed.cardId} />
        <p className="text-center text-[12px] text-slate-500">
          Payment is handled by ScalePay. After payment is confirmed, your order and downloads appear in My Purchases.{" "}
          <a href={product.externalUrl} target="_blank" rel="noopener noreferrer" className="underline">
            Open checkout in a new tab
          </a>
        </p>
      </div>
    );
  }

  if (product.scalePay && product.salesMode === "external" && product.externalUrl) {
    return (
      <div className="space-y-2">
        <a href={product.externalUrl} target="_blank" rel="noopener noreferrer" className={`btn-primary w-full ${pad}`}>
          {product.free ? "Get it on ScalePay" : "Buy securely on ScalePay"} <ExternalLink className="h-4 w-4" />
        </a>
        <p className="text-center text-[12px] text-slate-500">Payment is handled by ScalePay. After payment is confirmed, your order and downloads appear in My Purchases.</p>
      </div>
    );
  }

  if (product.salesMode === "external" && product.externalUrl) {
    return (
      <div className="space-y-2">
        <a href={product.externalUrl} target="_blank" rel="noopener noreferrer" className={`btn-primary w-full ${pad}`}>
          Get {product.typeLabel.toLowerCase()} on the creator&apos;s site <ExternalLink className="h-4 w-4" />
        </a>
        <p className="text-center text-[12px] text-slate-500">Checkout and delivery are handled by the creator&apos;s sales page.</p>
      </div>
    );
  }

  if (product.salesMode === "external" && !product.externalUrl) {
    return <p className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-3 py-2 text-[12px] text-amber-500">This product is not available for purchase right now.</p>;
  }

  if (owned) {
    return (
      <div className="space-y-2">
        <p className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-[13px] font-medium text-emerald-400">
          <CheckCircle2 className="h-4 w-4" /> You own this product
        </p>
        <Link href="/account/purchases" className={`btn-secondary w-full ${pad}`}>
          Open My Purchases
        </Link>
      </div>
    );
  }

  async function addToCart() {
    setError("");
    setNote("");
    setBusy("cart");
    const res = await postJson<{ count?: number }>("/api/marketplace/cart", { action: "add", productId: product.id });
    setBusy("");
    if (!res.ok) {
      setError(res.data.error || "Could not add this product to your cart.");
      return;
    }
    notifyCart(res.data.count);
    setNote("Added to your cart.");
  }

  async function buyNow() {
    setError("");
    setNote("");
    setBusy("buy");
    const res = await postJson<{ count?: number }>("/api/marketplace/cart", { action: "add", productId: product.id });
    if (!res.ok) {
      setBusy("");
      setError(res.data.error || "Could not add this product to your cart.");
      return;
    }
    notifyCart(res.data.count);
    router.push("/marketplace/checkout");
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={() => void addToCart()} disabled={busy !== ""} className={`btn-secondary flex-1 ${pad}`}>
          {busy === "cart" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingBag className="h-4 w-4" />}
          Add to cart
        </button>
        <button type="button" onClick={() => void buyNow()} disabled={busy !== ""} className={`btn-primary flex-1 ${pad}`}>
          {busy === "buy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
          {product.free ? "Get it free" : "Buy now"}
        </button>
      </div>
      {error && <p className="text-[12px] text-rose-500">{error}</p>}
      {note && (
        <p className="text-[12px] text-emerald-500">
          {note}{" "}
          <Link href="/marketplace/cart" className="underline">
            View cart
          </Link>
        </p>
      )}
    </div>
  );
}
