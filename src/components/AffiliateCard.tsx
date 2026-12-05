import { ArrowUpRight } from "lucide-react";

export default function AffiliateCard({
  affiliate,
}: {
  affiliate: { id: string; name: string; url: string; description: string; imageUrl: string; ctaText: string };
}) {
  return (
    <aside className="not-prose my-8 overflow-hidden rounded-2xl border border-brand-100 bg-linear-to-br from-brand-50/80 to-violet-50/60 p-5">
      <div className="flex items-start gap-4">
        {affiliate.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={affiliate.imageUrl}
            alt=""
            className="h-14 w-14 shrink-0 rounded-xl border border-white/60 object-cover"
          />
        ) : (
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-600 text-lg font-semibold text-white">
            {affiliate.name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-wider text-brand-700/70 uppercase">
            Sponsored pick
          </p>
          <p className="mt-0.5 text-base font-semibold text-slate-900">{affiliate.name}</p>
          {affiliate.description && (
            <p className="mt-1 text-[13px] leading-5 text-slate-600">{affiliate.description}</p>
          )}
          <a
            href={`/go/${affiliate.id}`}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="mt-2.5 inline-flex items-center gap-1 text-[12px] font-semibold text-brand-700 hover:underline"
          >
            {affiliate.ctaText} <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </aside>
  );
}
