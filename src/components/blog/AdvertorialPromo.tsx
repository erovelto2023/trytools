import Link from "next/link";
import { ArrowRight, Info, Wrench } from "lucide-react";

export type PromoTool = { slug: string; name: string; description: string };

/** The sticky offer card in the Advertorial layout. */
export default function AdvertorialPromo({ tools }: { tools: PromoTool[] }) {
  const featured = tools[0];

  return (
    <div className="rounded-3xl border border-brand-200 bg-linear-to-b from-brand-50 to-white p-5 shadow-sm">
      <p className="text-[11px] font-semibold tracking-wider text-brand-700 uppercase">
        {featured ? "Try it yourself" : "Free tools"}
      </p>

      {featured ? (
        <>
          <p className="mt-2 text-[15px] font-semibold tracking-tight text-slate-900">
            {featured.name}
          </p>
          <p className="mt-1 text-[12px] leading-5 text-slate-600">{featured.description}</p>
          <Link
            href={`/tools/${featured.slug}`}
            className="btn-primary mt-4 w-full justify-center text-[12px]"
          >
            Try it free <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          {tools.length > 1 && (
            <ul className="mt-4 space-y-2 border-t border-brand-100 pt-3">
              {tools.slice(1, 4).map((tool) => (
                <li key={tool.slug}>
                  <Link
                    href={`/tools/${tool.slug}`}
                    className="flex items-center gap-1.5 text-[12px] font-medium text-slate-600 hover:text-brand-700"
                  >
                    <Wrench className="h-3 w-3 text-brand-500" aria-hidden="true" /> {tool.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <p className="mt-2 text-[15px] font-semibold tracking-tight text-slate-900">
            Try a free tool
          </p>
          <p className="mt-1 text-[12px] leading-5 text-slate-600">
            Every TryTools tool runs in your browser. Free tools need no sign-up. No uploads.
          </p>
          <Link href="/tools" className="btn-primary mt-4 w-full justify-center text-[12px]">
            Browse tools <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </>
      )}

      <p className="mt-4 flex items-start gap-1.5 text-[10.5px] leading-4 text-slate-400">
        <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
        This is paid content. We label advertorials so readers know.
      </p>
    </div>
  );
}
