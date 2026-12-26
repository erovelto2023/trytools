"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Search } from "lucide-react";
import { ToolIcon } from "./ToolIcon";
import { categoryStyle } from "@/lib/category-style";

type SearchHit = {
  slug: string;
  name: string;
  category: string;
  icon: string;
};

export default function HeroSearch({ toolCount }: { toolCount: number }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState<SearchHit[]>([]);
  const [suggestion, setSuggestion] = useState<string | null>(null);

  /* The catalog stays on the server, so the browser only gets the matches. */
  useEffect(() => {
    const text = query.trim();
    if (!text) {
      setResults([]);
      setSuggestion(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/tools/search?q=${encodeURIComponent(text)}&limit=6`,
          { signal: controller.signal }
        );
        const data = await response.json();
        setResults(data.results ?? []);
        setSuggestion(data.suggestion ?? null);
      } catch {
        /* A failed search keeps the last results. */
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const showResults = focused && query.trim().length > 0;

  function open(slug: string) {
    router.push(`/tools/${slug}`);
  }

  return (
    <div className="relative mx-auto mt-7 w-full max-w-2xl text-left">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          router.push(query.trim() ? `/tools?q=${encodeURIComponent(query.trim())}` : "/tools");
        }}
        className="relative"
      >
        <Search className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-brand-600" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder={`Search ${toolCount} tools…`}
          aria-label="Search tools"
          className="h-16 w-full rounded-2xl border border-slate-200 bg-white pr-36 pl-12 text-[15px] text-slate-900 shadow-2xl shadow-slate-900/15 outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        />
        <button
          type="submit"
          className="tt-grad-btn absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1.5 rounded-xl px-5 py-3 text-sm font-semibold transition"
        >
          Search <ArrowRight className="h-4 w-4" />
        </button>
      </form>
      <p className="mt-2.5 text-center text-[12px] text-slate-500 lg:text-left">
        {toolCount} tools ready to use. Press <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] text-slate-500">Ctrl</kbd> + <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[10px] text-slate-500">K</kbd> to search from any page.
      </p>

      {showResults && (
        <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl shadow-slate-900/30">
          {results.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-slate-500">
              <p>
                Nothing found.{" "}
                <button
                  type="button"
                  onClick={() => router.push("/tools")}
                  className="font-medium text-brand-600"
                >
                  Browse all tools
                </button>
              </p>
              {suggestion && (
                <p className="mt-2">
                  Did you mean{" "}
                  <button
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setQuery(suggestion)}
                    className="font-medium text-brand-600 hover:underline"
                  >
                    {suggestion}
                  </button>
                  ?
                </p>
              )}
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              {results.map((tool) => {
                const style = categoryStyle(tool.category);
                return (
                  <button
                    key={tool.slug}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => open(tool.slug)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-linear-to-br ${style.gradient} text-white`}
                    >
                      <ToolIcon name={tool.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-900">{tool.name}</span>
                      <span className="block truncate text-xs text-slate-500">{tool.category}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
