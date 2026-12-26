import { redirect } from "next/navigation";
import AccessCards from "@/components/marketplace/AccessCards";
import { getCurrentUser } from "@/lib/auth";
import { formatBytes } from "@/lib/marketplace/core";
import { getAccessForUser } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

export const metadata = { title: "Download library" };

export default async function AccountDownloadsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account/downloads");
  const accesses = await getAccessForUser(user.id, user.email);
  const active = accesses.filter((access) => access.active && (access.downloads.length > 0 || access.externalDeliveryUrl));
  const totalFiles = active.reduce((sum, access) => sum + access.downloads.length, 0);
  const totalBytes = active.reduce((sum, access) => sum + access.downloads.reduce((inner, file) => inner + file.size, 0), 0);

  return (
    <div>
      <h1 className="mkt-heading text-2xl font-bold text-slate-900 sm:text-3xl">Download library</h1>
      <p className="mt-1 text-sm text-slate-500">
        {active.length > 0
          ? `${active.length} ${active.length === 1 ? "product" : "products"} with ${totalFiles} ${totalFiles === 1 ? "file" : "files"} ready (${formatBytes(totalBytes)}).`
          : "Files from your purchases appear here."}{" "}
        Links are signed, expire after 10 minutes and count against each product&apos;s download limit.
      </p>
      <div className="mt-5">
        <AccessCards accesses={active} emptyText="Nothing to download yet. Buy a product or add a free one and its files show up here." />
      </div>
    </div>
  );
}
