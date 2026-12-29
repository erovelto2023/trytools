import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Package } from "lucide-react";
import AccountLicenseManager from "@/components/licensing/AccountLicenseManager";
import { getCurrentUser } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { listBuyerLicenses } from "@/lib/licensing/fulfillment";
import { stripeConfigured, testPaymentsEnabled } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Licenses & devices" };

export default async function AccountLicensesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/licenses");
  await dbConnect();
  const licenses = await listBuyerLicenses(user.id, user.email);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            Licenses &amp; devices
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Copy your software license keys, check your plan and expiry, and remove devices when you
            move the software to another computer.
          </p>
        </div>
        <Link href="/account/purchases" className="btn-secondary !px-4 !py-2 text-[13px]">
          <Package className="h-4 w-4" /> My Purchases
        </Link>
      </div>
      <div className="mt-6">
        <AccountLicenseManager
          initialLicenses={licenses}
          stripeEnabled={stripeConfigured()}
          testPaymentsEnabled={testPaymentsEnabled()}
        />
      </div>
    </div>
  );
}
