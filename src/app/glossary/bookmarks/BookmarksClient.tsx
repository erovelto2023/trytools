"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkX, Search, BookOpen } from "lucide-react";

interface SavedTerm {
  term: string;
  slug: string;
  savedAt: string;
}

export default function BookmarksClient({ name }: { name: string }) {
  const [bookmarks, setBookmarks] = useState<SavedTerm[]>([]);
  const [search, setSearch] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const meta = JSON.parse(localStorage.getItem("glossary-bookmarks-meta") || "{}");
    const items: SavedTerm[] = Object.values(meta);
    setBookmarks(items.sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()));
    setLoaded(true);
  }, []);

  const removeBookmark = (slug: string) => {
    const saved: string[] = JSON.parse(localStorage.getItem("glossary-bookmarks") || "[]");
    localStorage.setItem("glossary-bookmarks", JSON.stringify(saved.filter((item) => item !== slug)));
    const meta = JSON.parse(localStorage.getItem("glossary-bookmarks-meta") || "{}");
    delete meta[slug];
    localStorage.setItem("glossary-bookmarks-meta", JSON.stringify(meta));
    setBookmarks((prev) => prev.filter((item) => item.slug !== slug));
  };

  const filtered = bookmarks.filter((item) =>
    item.term.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" /> Saved terms
        </span>
        <Link href="/glossary" className="chip hover:border-brand-300 hover:text-brand-700">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> All terms
        </Link>
        <Link href="/glossary/study" className="chip hover:border-brand-300 hover:text-brand-700">
          Study mode
        </Link>
      </div>

      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">
        Your saved glossary
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Welcome back, {name}. You have <strong>{bookmarks.length}</strong> saved{" "}
        {bookmarks.length === 1 ? "term" : "terms"}. Saved terms live in this browser.
      </p>

      {bookmarks.length > 0 && (
        <div className="relative mt-6">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your saved terms..."
            className="field !rounded-2xl !pl-11"
          />
        </div>
      )}

      {loaded && bookmarks.length === 0 && (
        <div className="card mt-6 p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">No bookmarks yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Open any glossary term and press Bookmark. It will show here for quick access.
          </p>
          <Link href="/glossary" className="btn-primary mt-5">
            Browse the glossary
          </Link>
        </div>
      )}

      {filtered.length > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {filtered.map((item) => (
            <div
              key={item.slug}
              className="card group flex items-start justify-between gap-3 p-5"
            >
              <div>
                <Link
                  href={`/glossary/${item.slug}`}
                  className="text-base font-semibold text-slate-900 hover:text-brand-700"
                >
                  {item.term}
                </Link>
                <p className="mt-1 text-xs text-slate-400">
                  Saved{" "}
                  {new Date(item.savedAt).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <button
                onClick={() => removeBookmark(item.slug)}
                title="Remove bookmark"
                aria-label={`Remove ${item.term} from saved terms`}
                className="mt-1 shrink-0 text-slate-300 transition hover:text-rose-500"
              >
                <BookmarkX className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {bookmarks.length > 0 && filtered.length === 0 && (
        <p className="mt-8 text-center text-sm text-slate-500">
          No saved terms match &ldquo;{search}&rdquo;.
        </p>
      )}
    </div>
  );
}
