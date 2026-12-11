import Link from "next/link";
import type { ReactNode } from "react";
import { Search } from "lucide-react";

/** The search row used above every table. */
export default function SearchToolbar({
  action,
  name = "q",
  defaultValue = "",
  placeholder = "Search YouTube…",
  clearHref,
  extra,
  submitLabel = "Search",
  inputLabel = "Search YouTube",
}: {
  action: string;
  name?: string;
  defaultValue?: string;
  placeholder?: string;
  clearHref?: string;
  extra?: ReactNode;
  submitLabel?: string;
  inputLabel?: string;
}) {
  return (
    <form
      action={action}
      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            id="rs-search"
            name={name}
            defaultValue={defaultValue}
            placeholder={placeholder}
            aria-label={inputLabel}
            className="field h-11 pl-10"
          />
        </div>

        {extra && <div className="flex flex-wrap items-center gap-2">{extra}</div>}

        <button type="submit" className="btn-primary h-11 shrink-0 px-5">
          <Search className="h-4 w-4" aria-hidden="true" />
          {submitLabel}
        </button>

        {defaultValue && clearHref && (
          <Link href={clearHref} className="btn-secondary h-11 shrink-0">
            Clear
          </Link>
        )}
      </div>
    </form>
  );
}
