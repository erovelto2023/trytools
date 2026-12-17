import { List } from "lucide-react";
import type { Heading } from "@/lib/markdown";

/** A short list of the headings in a long post. Hidden for short posts. */
export default function TableOfContents({ headings }: { headings: Heading[] }) {
  if (headings.length < 3) return null;

  return (
    <nav aria-label="Table of contents" className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
        <List className="h-3.5 w-3.5" aria-hidden="true" /> In this guide
      </p>
      <ol className="mt-3 space-y-1.5 text-[13px] leading-6">
        {headings.map((heading) => (
          <li key={heading.id} className={heading.level === 3 ? "pl-4" : ""}>
            <a
              href={`#${heading.id}`}
              className="text-slate-600 underline decoration-slate-200 underline-offset-2 transition hover:text-brand-600 hover:decoration-brand-300"
            >
              {heading.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
