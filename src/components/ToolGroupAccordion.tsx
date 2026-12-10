import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

/**
 * A tool group that folds away when it gets long. Short groups stay open.
 */
export default function ToolGroupAccordion({
  id,
  name,
  count,
  unit,
  description,
  children,
}: {
  id: string;
  name: string;
  count: number;
  /** Singular word for the items, e.g. "maker". */
  unit: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <details
      id={id}
      open={count <= 8}
      className="group scroll-mt-24 rounded-2xl border border-slate-200 bg-white"
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">{name}</h2>
        <span className="text-xs font-medium text-slate-400">
          {count} {count === 1 ? unit : `${unit}s`}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="ml-auto h-4 w-4 text-slate-400 transition group-open:rotate-180"
        />
      </summary>

      <div className="border-t border-slate-100 p-4">
        <p className="text-[13px] leading-6 text-slate-500">{description}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
      </div>
    </details>
  );
}
