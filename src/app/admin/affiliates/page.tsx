import AffiliateManager from "@/components/admin/AffiliateManager";
import { safeDb } from "@/lib/mongodb";
import { Affiliate } from "@/lib/models";
import { serializeAffiliate } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export default async function AdminAffiliatesPage() {
  const affiliates = await safeDb(async () => {
    const docs = await Affiliate.find().sort({ priority: -1, createdAt: -1 }).lean();
    return docs.map(serializeAffiliate);
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Affiliates</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
        Add partner products and their tracked links. Floating cards rotate on tool pages, and any
        affiliate can be featured inside a blog post from the editor. Clicks through{" "}
        <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">/go/…</code> are counted
        automatically.
      </p>

      <AffiliateManager initialAffiliates={affiliates} />
    </div>
  );
}
