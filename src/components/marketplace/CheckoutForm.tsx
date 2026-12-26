"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CreditCard, FlaskConical, Loader2, Lock } from "lucide-react";
import { notifyCart, postJson } from "@/lib/marketplace/client";
import { formatMoney } from "@/lib/marketplace/core";
import type { CartView } from "@/lib/marketplace/types";

export default function CheckoutForm({
  cart,
  defaultEmail,
  defaultName,
  signedIn,
  allowGuest,
  stripeReady,
  testEnabled,
  externalNote,
}: {
  cart: CartView;
  defaultEmail: string;
  defaultName: string;
  signedIn: boolean;
  allowGuest: boolean;
  stripeReady: boolean;
  testEnabled: boolean;
  externalNote: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState(defaultName);
  const [notes, setNotes] = useState("");
  const [provider, setProvider] = useState<"stripe" | "test">(stripeReady ? "stripe" : "test");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const isFree = cart.totalCents === 0;
  const lines = cart.lines.filter((line) => line.available);

  if (!signedIn && !allowGuest) {
    return (
      <div className="mkt-card p-8 text-center">
        <h2 className="mkt-heading text-lg font-semibold text-slate-900">Sign in to check out</h2>
        <p className="mt-1 text-sm text-slate-500">This store needs an account before purchase. Your cart is saved.</p>
        <Link href="/login?next=%2Fmarketplace%2Fcheckout" className="btn-primary mt-4">
          Sign in to continue
        </Link>
      </div>
    );
  }

  if (!isFree && !stripeReady && !testEnabled) {
    return (
      <div className="mkt-card p-8 text-center">
        <h2 className="mkt-heading text-lg font-semibold text-slate-900">Payments are not set up yet</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
          The store owner still needs to connect a payment provider (Stripe). Your cart is saved and no order was created.
        </p>
        <Link href="/marketplace/cart" className="btn-secondary mt-4">
          Back to cart
        </Link>
      </div>
    );
  }

  async function pay(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid email address for your receipt and downloads.");
      return;
    }
    if (name.trim().length < 2) {
      setError("Enter your name.");
      return;
    }
    setBusy(true);
    const effectiveProvider = isFree ? (stripeReady ? "stripe" : "test") : provider;
    const res = await postJson<{ redirect?: string; paid?: boolean }>("/api/marketplace/checkout", {
      provider: effectiveProvider,
      email: email.trim(),
      name: name.trim(),
      notes: notes.trim(),
    });
    if (!res.ok || !res.data.redirect) {
      setBusy(false);
      setError(res.data.error || "Checkout could not start. Please try again.");
      return;
    }
    notifyCart(0);
    const target = res.data.redirect;
    if (/^https?:\/\//i.test(target)) {
      window.location.assign(target);
    } else {
      router.push(target);
      router.refresh();
    }
  }

  return (
    <form onSubmit={pay} className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <section className="mkt-card p-5">
          <h2 className="mkt-heading text-lg font-semibold text-slate-900">1. Your details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mkt-checkout-email" className="label">
                Email (receipt and downloads)
              </label>
              <input
                id="mkt-checkout-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={signedIn}
                required
                autoComplete="email"
                placeholder="you@example.com"
                className="field disabled:opacity-70"
              />
              {signedIn && <p className="mt-1.5 text-[11px] text-slate-500">Receipts go to your account email.</p>}
            </div>
            <div>
              <label htmlFor="mkt-checkout-name" className="label">
                Full name
              </label>
              <input id="mkt-checkout-name" value={name} onChange={(event) => setName(event.target.value)} required autoComplete="name" placeholder="Your name" className="field" />
            </div>
          </div>
          <div className="mt-4">
            <label htmlFor="mkt-checkout-notes" className="label">
              Order note (optional)
            </label>
            <textarea id="mkt-checkout-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={500} placeholder="Anything the store owner should know?" className="field" />
          </div>
          {!signedIn && (
            <p className="mt-3 text-[12px] text-slate-500">
              Buying as a guest.{" "}
              <Link href="/login?next=%2Fmarketplace%2Fcheckout" className="font-medium text-brand-600 underline">
                Sign in
              </Link>{" "}
              to keep this order in your account. You can also use the secure order link in your receipt.
            </p>
          )}
        </section>

        <section className="mkt-card p-5">
          <h2 className="mkt-heading text-lg font-semibold text-slate-900">2. Payment</h2>
          {isFree ? (
            <p className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-[13px] text-emerald-500">
              Your total is {formatMoney(0, cart.currency)}. No payment is needed — your free products are delivered as soon as you place the order.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {stripeReady && (
                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${provider === "stripe" ? "border-[#5cc8ff] bg-blue-400/5" : "border-slate-200 hover:border-slate-300"}`}>
                  <input type="radio" name="provider" checked={provider === "stripe"} onChange={() => setProvider("stripe")} className="mt-1" />
                  <span>
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <CreditCard className="h-4 w-4" /> Card payment via Stripe
                    </span>
                    <span className="mt-0.5 block text-[12px] text-slate-500">You finish the payment on Stripe&apos;s secure checkout page. Your order is completed only after Stripe confirms the payment.</span>
                  </span>
                </label>
              )}
              {testEnabled && (
                <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${provider === "test" ? "border-[#5cc8ff] bg-blue-400/5" : "border-slate-200 hover:border-slate-300"}`}>
                  <input type="radio" name="provider" checked={provider === "test"} onChange={() => setProvider("test")} className="mt-1" />
                  <span>
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <FlaskConical className="h-4 w-4" /> Test payment (development)
                    </span>
                    <span className="mt-0.5 block text-[12px] text-slate-500">No real money moves. The server records a test payment and delivers the files so the full flow can be tested.</span>
                  </span>
                </label>
              )}
              {externalNote && <p className="text-[12px] text-slate-500">{externalNote}</p>}
            </div>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3.5 py-2.5 text-[13px] text-rose-500">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy || (cart.hasExternalOnly || cart.hasUnavailable)} className="btn-primary mt-5 w-full sm:w-auto">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {isFree ? "Place free order" : provider === "test" && !stripeReady ? "Pay with test payment" : `Pay ${formatMoney(cart.totalCents, cart.currency)}`}
          </button>
          <p className="mt-2 text-[11px] text-slate-500">Access is granted only after the payment is verified on the server. We never rely on a browser redirect alone.</p>
        </section>
      </div>

      <aside className="mkt-card h-fit p-5 lg:sticky lg:top-36">
        <h2 className="mkt-heading text-lg font-semibold text-slate-900">Your order</h2>
        <ul className="mt-4 space-y-3">
          {lines.map((line) => (
            <li key={line.productId} className="flex items-start justify-between gap-3 text-[13px]">
              <span className="min-w-0">
                <span className="block truncate font-medium text-slate-800">{line.title}</span>
                <span className="text-[11px] text-slate-500">{line.typeLabel}</span>
              </span>
              <span className="shrink-0 font-semibold text-slate-800">{line.unitPriceCents === 0 ? "Free" : formatMoney(line.unitPriceCents, cart.currency)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-slate-200/60 pt-4 text-[13.5px]">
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
        <Link href="/marketplace/cart" className="mt-4 inline-block text-[12px] font-medium text-brand-600 hover:underline">
          ← Edit cart or coupon
        </Link>
      </aside>
    </form>
  );
}
