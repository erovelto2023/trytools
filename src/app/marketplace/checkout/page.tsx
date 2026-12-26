import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import CheckoutForm from "@/components/marketplace/CheckoutForm";
import { getCurrentUser } from "@/lib/auth";
import { getCartView, stripeConfigured, testPaymentsEnabled } from "@/lib/marketplace/commerce";
import { getSettings } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: true } };

export default async function MarketplaceCheckoutPage() {
  const [cart, user, settings] = await Promise.all([getCartView(), getCurrentUser(), getSettings()]);
  if (!cart.lines.length || cart.hasExternalOnly || cart.hasUnavailable || !cart.lines.some((line) => line.available)) {
    redirect("/marketplace/cart");
  }
  const stripeReady = stripeConfigured();
  const testEnabled = testPaymentsEnabled();

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
      <nav aria-label="Breadcrumb" className="mb-3 text-[12px] text-slate-500">
        <Link href="/marketplace/cart" className="hover:text-slate-900">
          Cart
        </Link>
        <span className="mx-1">/</span>
        <span className="text-slate-700">Checkout</span>
      </nav>
      <h1 className="mkt-heading mb-2 text-3xl font-bold text-slate-900 sm:text-4xl">Checkout</h1>
      <p className="mb-6 max-w-2xl text-sm text-slate-500">
        Complete your details and choose a payment method. Your order is created first and your files are unlocked only after the payment is confirmed on the server.
      </p>
      <CheckoutForm
        cart={cart}
        defaultEmail={user?.email ?? ""}
        defaultName={user?.name ?? ""}
        signedIn={Boolean(user)}
        allowGuest={settings.allowGuestCheckout}
        stripeReady={stripeReady}
        testEnabled={testEnabled}
        externalNote={settings.externalCheckoutNote}
      />
    </div>
  );
}
