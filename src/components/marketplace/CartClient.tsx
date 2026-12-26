"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, ArrowRight, Loader2, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { notifyCart, postJson } from "@/lib/marketplace/client";
import { formatMoney } from "@/lib/marketplace/core";
import type { CartView } from "@/lib/marketplace/types";

export default function CartClient({ initial, cancelled = false }: { initial: CartView; cancelled?: boolean }) {
  const router = useRouter();
  const [cart, setCart] = useState<CartView>(initial);
  const [coupon, setCoupon] = useState(initial.coupon?.code ?? "");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function act(action: string, payload: Record<string, unknown> = {}) {
    setBusy(action);
    setError("");
    setMessage("");
    const res = await postJson<{ cart?: CartView; count?: number; messages?: string[] }>("/api/marketplace/cart", { action, ...payload });
    setBusy("");
    if (!res.ok && !res.data.cart) {
      setError(res.data.error || "Could not update your cart.");
      return;
    }
    if (res.data.cart) setCart(res.data.cart);
    if (typeof res.data.count === "number") notifyCart(res.data.count);
    if (!res.ok) {
      setError(res.data.error || "Could not update your cart.");
      return;
    }
    if (res.data.messages && res.data.messages.length) setMessage(res.data.messages.join(" "));
    if (action === "removeCoupon") setCoupon("");
  }

  if (!cart.lines.length) {
    return (
      <div className="mkt-card p-10 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-400/10 text-blue-400">
          <ShoppingBag className="h-5 w-5" />
        </span>
        <h2 className="mkt-heading mt-3 text-xl font-semibold text-slate-900">Your cart is empty</h2>
        <p className="mt-1 text-sm text-slate-500">Find an ebook, template, course or bundle to get started.</p>
        <Link href="/marketplace/all" className="btn-primary mt-4">
          Browse the marketplace
        </Link>
      </div>
    );
  }

  const canCheckout = cart.lines.some((line) => line.available) && !cart.hasExternalOnly;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-3">
        {cancelled && (
          <p className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-2.5 text-[13px] text-amber-500">Payment was cancelled. Your cart is saved and nothing was charged.</p>
        )}
        {cart.hasUnavailable && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-2.5 text-[13px] text-amber-500">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Some items are no longer available and cannot be purchased. Remove them to continue.
          </p>
        )}
        {cart.hasExternalOnly && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-2.5 text-[13px] text-amber-500">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Some items use external checkout on the creator&apos;s site. Remove them to check out here.
          </p>
        )}

        {cart.lines.map((line) => (
          <article key={line.productId} className="mkt-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
            <Link href={`/marketplace/product/${line.slug}`} className="block h-20 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-32">
              {line.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={line.image} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="mkt-hero block h-full w-full" />
              )}
            </Link>
            <div className="min-w-0 flex-1">
              <h3 className="mkt-heading text-[15px] font-semibold text-slate-900">
                <Link href={`/marketplace/product/${line.slug}`} className="hover:text-brand-600">
                  {line.title}
                </Link>
              </h3>
              <p className="mt-0.5 text-[12px] text-slate-500">
                {line.typeLabel} · Quantity 1 (digital licence)
                {!line.available && <span className="ml-1 font-semibold text-amber-500">· Not available</span>}
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:justify-center">
              <div className="text-right">
                <p className="mkt-heading text-base font-bold text-slate-900">{line.unitPriceCents === 0 ? "Free" : formatMoney(line.unitPriceCents, cart.currency)}</p>
                {line.unitPriceCents < line.regularPriceCents && <p className="text-[12px] text-slate-400 line-through">{formatMoney(line.regularPriceCents, cart.currency)}</p>}
              </div>
              <button
                type="button"
                onClick={() => void act("remove", { productId: line.productId })}
                disabled={busy !== ""}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-slate-500 transition hover:bg-rose-400/10 hover:text-rose-500 disabled:opacity-60"
              >
                {busy === "remove" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} Remove
              </button>
            </div>
          </article>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Link href="/marketplace/all" className="btn-secondary !px-4 !py-2 text-[13px]">
            Continue shopping
          </Link>
          <button type="button" onClick={() => void act("clear")} disabled={busy !== ""} className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-rose-500 disabled:opacity-60">
            <X className="h-3.5 w-3.5" /> Clear cart
          </button>
        </div>
      </div>

      <aside className="mkt-card h-fit p-5 lg:sticky lg:top-36">
        <h2 className="mkt-heading text-lg font-semibold text-slate-900">Order summary</h2>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            void act("applyCoupon", { code: coupon });
          }}
          className="mt-4"
        >
          <label htmlFor="mkt-coupon" className="label">
            Coupon code
          </label>
          {cart.coupon ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2.5">
              <span className="flex items-center gap-2 text-[13px] font-medium text-emerald-500">
                <Tag className="h-4 w-4" /> {cart.coupon.code} · {cart.coupon.label}
              </span>
              <button type="button" onClick={() => void act("removeCoupon")} disabled={busy !== ""} aria-label="Remove coupon" className="rounded-md p-1 text-slate-500 hover:bg-white/10 hover:text-rose-500">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input id="mkt-coupon" value={coupon} onChange={(event) => setCoupon(event.target.value.toUpperCase())} placeholder="ENTER CODE" maxLength={40} className="field !py-2 min-w-0 flex-1 text-[13px] uppercase" />
              <button type="submit" disabled={busy !== "" || !coupon.trim()} className="btn-secondary !px-4 !py-2 text-[13px]">
                {busy === "applyCoupon" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Apply"}
              </button>
            </div>
          )}
          {cart.couponError && !cart.coupon && <p className="mt-1.5 text-[12px] text-rose-500">{cart.couponError}</p>}
        </form>

        <dl className="mt-5 space-y-2 border-t border-slate-200/60 pt-4 text-[13.5px]">
          <div className="flex justify-between">
            <dt className="text-slate-500">Subtotal</dt>
            <dd className="font-medium text-slate-800">{formatMoney(cart.subtotalCents, cart.currency)}</dd>
          </div>
          {cart.discountCents > 0 && (
            <div className="flex justify-between text-emerald-500">
              <dt>Discount{cart.coupon ? ` (${cart.coupon.code})` : ""}</dt>
              <dd>−{formatMoney(cart.discountCents, cart.currency)}</dd>
            </div>
          )}
          {cart.taxEnabled && (
            <div className="flex justify-between">
              <dt className="text-slate-500">Tax ({cart.taxRatePercent}%)</dt>
              <dd className="font-medium text-slate-800">{formatMoney(cart.taxCents, cart.currency)}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-slate-200/60 pt-3">
            <dt className="mkt-heading font-semibold text-slate-900">Total</dt>
            <dd className="mkt-heading text-2xl font-bold text-slate-900">{formatMoney(cart.totalCents, cart.currency)}</dd>
          </div>
        </dl>

        {error && <p className="mt-3 text-[12px] text-rose-500">{error}</p>}
        {message && <p className="mt-3 text-[12px] text-emerald-500">{message}</p>}

        <button type="button" onClick={() => router.push("/marketplace/checkout")} disabled={!canCheckout} className="btn-primary mt-4 w-full">
          Proceed to checkout <ArrowRight className="h-4 w-4" />
        </button>
        <p className="mt-2 text-center text-[11px] text-slate-500">Secure checkout. Digital delivery right after payment is confirmed.</p>
      </aside>
    </div>
  );
}
