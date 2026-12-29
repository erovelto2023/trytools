import Link from "next/link";
import { redirect } from "next/navigation";
import AccessCards from "@/components/marketplace/AccessCards";
import { getCurrentUser } from "@/lib/auth";
import { getAccessForUser } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

export const metadata = { title: "My Purchases" };

export default async function AccountPurchasesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/purchases");
  const accesses = await getAccessForUser(user.id, user.email);
  const owned = accesses.filter((access) => access.active);
  const inactive = accesses.filter((access) => !access.active);

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">My Purchases</h1>
      <p className="mt-1 mb-5 text-sm text-slate-500">
        Every product you own, with order numbers, purchase dates, file versions and secure download buttons.{" "}
        <Link href="/account/downloads" className="font-medium text-brand-600 hover:underline">
          Open the download library
        </Link>
        . For software license keys and activated devices, open{" "}
        <Link href="/account/licenses" className="font-medium text-brand-600 hover:underline">
          Licenses &amp; devices
        </Link>
        .
      </p>
      <AccessCards accesses={owned} emptyText="No active purchases yet. Products you buy — including products included in bundles — appear here." />
      {inactive.length > 0 && (
        <section className="mt-8">
          <h2 className="mkt-heading mb-3 text-lg font-semibold text-slate-900">Inactive access</h2>
          <AccessCards accesses={inactive} />
        </section>
      )}
      <p className="mt-5 text-[12px] text-slate-500">
        Bought a product?{" "}
        <Link href="/marketplace/all" className="font-medium text-brand-600 hover:underline">
          Open its product page
        </Link>{" "}
        to leave a verified review.
      </p>
    </div>
  );
}
