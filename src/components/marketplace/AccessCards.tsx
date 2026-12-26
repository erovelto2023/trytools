import Link from "next/link";
import { Download, ExternalLink, FileText, Lock } from "lucide-react";
import { formatBytes, formatShortDate } from "@/lib/marketplace/core";
import type { AccessView } from "@/lib/marketplace/types";

/** Customer-facing list of owned products with signed download buttons. Server-safe. */
export default function AccessCards({ accesses, emptyText }: { accesses: AccessView[]; emptyText?: string }) {
  if (!accesses.length) {
    return (
      <div className="mkt-card p-8 text-center">
        <p className="text-sm text-slate-500">{emptyText || "No purchases yet. Your products and download links will appear here after checkout."}</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-[12px] text-slate-500">Download links are private and expire after 10 minutes. Reload this page to get fresh links.</p>
      {accesses.map((access) => (
        <article key={access.id} className="mkt-card p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row">
            <Link href={`/marketplace/product/${access.productSlug}`} className="block h-20 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-32">
              {access.productImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={access.productImage} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="mkt-hero block h-full w-full" />
              )}
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="mkt-heading text-base font-semibold text-slate-900">
                  {access.productSlug ? (
                    <Link href={`/marketplace/product/${access.productSlug}`} className="hover:text-brand-600">
                      {access.productTitle}
                    </Link>
                  ) : (
                    access.productTitle
                  )}
                </h3>
                {access.source === "bundle" && <span className="mkt-chip">Included in bundle</span>}
                {access.source === "free" && <span className="mkt-chip">Free product</span>}
                {!access.active && (
                  <span className="mkt-chip !border-rose-400/30 !bg-rose-400/10 !text-rose-400">
                    <Lock className="h-3 w-3" /> Inactive
                  </span>
                )}
              </div>
              <p className="mt-1 text-[12px] text-slate-500">
                Order {access.orderNumber || "—"} · Added {formatShortDate(access.grantedAt)}
                {access.expiresAt ? ` · Access ends ${formatShortDate(access.expiresAt)}` : " · Lifetime access"}
                {access.downloadLimit > 0 ? ` · Downloads ${access.downloadsUsed}/${access.downloadLimit}` : ""}
              </p>

              {access.active ? (
                <div className="mt-3 space-y-2">
                  {access.scaleNote && (
                    <p className="rounded-xl border border-brand-400/25 bg-brand-400/5 px-3 py-2 text-[12px] leading-5 text-slate-700">
                      <span className="font-semibold text-brand-600">What you get:</span> {access.scaleNote}
                    </p>
                  )}
                  {access.downloads.length > 0 && (
                    <ul className="space-y-1.5">
                      {access.downloads.map((file) => (
                        <li key={file.fileId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/60 px-3 py-2">
                          <span className="flex min-w-0 items-center gap-2 text-[13px] text-slate-700">
                            <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                            <span className="truncate">{file.filename}</span>
                            <span className="shrink-0 text-[11px] text-slate-400">
                              v{file.version} · {formatBytes(file.size)}
                            </span>
                          </span>
                          <a href={file.url} download={file.filename} className="btn-primary !px-3.5 !py-1.5 text-[12px]">
                            <Download className="h-3.5 w-3.5" /> Download
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {access.externalDeliveryUrl && (
                    <a href={access.externalDeliveryUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary !px-3.5 !py-1.5 text-[12px]">
                      Open access link <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {access.downloads.length === 0 && !access.externalDeliveryUrl && (
                    <p className="rounded-xl border border-slate-200/70 bg-slate-50/60 px-3 py-2 text-[12px] text-slate-500">
                      This product has no files yet. The store owner will add them to your account when they are ready.
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 rounded-xl border border-rose-400/20 bg-rose-400/5 px-3 py-2 text-[12px] text-rose-400">{access.notes || "This access is not active."}</p>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
