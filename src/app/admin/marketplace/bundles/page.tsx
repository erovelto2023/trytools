import Link from "next/link";
import { ExternalLink, Layers, Plus } from "lucide-react";
import { formatShortDate } from "@/lib/marketplace/core";
import { listAdminProducts } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

export default async function AdminBundlesPage() {
  const data = await listAdminProducts({ type: "bundle", limit: 100 });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mkt-heading text-2xl font-bold text-slate-900">Bundles</h1>
          <p className="mt-0.5 max-w-2xl text-[13px] text-slate-500">
            A bundle is a product that contains other products. Set the bundle price lower than the sum of its parts, pick the included products in the editor, and give it its own sales page. After purchase, every included product is granted to the buyer automatically — products already owned in the same order are not granted twice.
          </p>
        </div>
        <Link href="/admin/marketplace/products/new?type=bundle" className="btn-primary !px-4 !py-2 text-[12.5px]">
          <Plus className="h-4 w-4" /> New bundle
        </Link>
      </div>

      {data.items.length === 0 ? (
        <div className="mkt-card mt-4 p-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-violet-400/10 text-violet-400">
            <Layers className="h-5 w-5" />
          </span>
          <h2 className="mkt-heading mt-3 text-lg font-semibold text-slate-900">No bundles yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">Create your individual products first, then package them into a bundle at a lower price.</p>
          <Link href="/admin/marketplace/products/new?type=bundle" className="btn-primary mt-4">
            <Plus className="h-4 w-4" /> Create the first bundle
          </Link>
        </div>
      ) : (
        <div className="mkt-card mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse">
            <thead className="border-b border-slate-200/60">
              <tr className="text-left text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-3 py-2.5">Bundle</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Bundle price</th>
                <th className="px-3 py-2.5">Sales</th>
                <th className="px-3 py-2.5">Updated</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 text-[12.5px]">
              {data.items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt="" className="h-10 w-14 shrink-0 rounded-lg border border-slate-200 object-cover" />
                      ) : (
                        <span className="grid h-10 w-14 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-400"><Layers className="h-4 w-4" /></span>
                      )}
                      <div className="min-w-0">
                        <Link href={`/admin/marketplace/products/${item.id}`} className="block max-w-[220px] truncate font-semibold text-slate-900 hover:text-brand-600">{item.title}</Link>
                        <span className="block max-w-[220px] truncate text-[11px] text-slate-500">/{item.slug}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${item.status === "published" ? "bg-emerald-400/15 text-emerald-500" : item.status === "draft" ? "bg-amber-400/15 text-amber-500" : "bg-slate-400/15 text-slate-500"}`}>{item.status}</span>
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">
                    {item.finalPriceCents === 0 ? "Free" : `${(item.finalPriceCents / 100).toFixed(2)} ${item.currency}`}
                    {item.salePriceCents !== null && item.salePriceCents < item.priceCents && <span className="block text-[11px] text-slate-400 line-through">{(item.priceCents / 100).toFixed(2)} {item.currency}</span>}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{item.salesCount}</td>
                  <td className="px-3 py-2.5 text-slate-600">{formatShortDate(item.updatedAt)}</td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex gap-2">
                      <Link href={`/admin/marketplace/products/${item.id}`} className="rounded-lg px-2 py-1 text-[12px] font-semibold text-brand-600 hover:bg-blue-400/10">Edit</Link>
                      {item.status === "published" && (
                        <a href={`/marketplace/product/${item.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-slate-500 hover:bg-slate-100">
                          View <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
