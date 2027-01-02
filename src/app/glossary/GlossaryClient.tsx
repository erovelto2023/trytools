"use client";

import { useEffect, useMemo, useState, Suspense, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Bookmark,
  ChevronRight,
  HelpCircle,
  Layers,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
} from "lucide-react";
import TagCloud from "@/components/glossary/TagCloud";
import TermOfTheDay from "@/components/glossary/TermOfTheDay";

type GlossaryTermLight = {
  _id?: string;
  id?: string;
  term: string;
  slug: string;
  shortDefinition?: string;
  aeoSummary?: string;
  definition?: string;
  category?: string;
  tags?: string[];
  contentLevel?: string;
};

interface GlossaryClientProps {
  initialTerms: GlossaryTermLight[];
  categories: string[];
  /* True when the page shows its own hero above this list. */
  embedded?: boolean;
  /* Server blocks shown under the search box: paths, goals, most read and more. */
  children?: ReactNode;
}

const ITEMS_PER_PAGE = 24;

function getLevenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i += 1) matrix[i] = [i];
  for (let j = 0; j <= a.length; j += 1) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i += 1) {
    for (let j = 1; j <= a.length; j += 1) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1)
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

function GlossaryClientInner({ initialTerms, categories, embedded = false, children }: GlossaryClientProps) {
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeLetter, setActiveLetter] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedTag, setSelectedTag] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);

  const characters = ["0-9", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];

  useEffect(() => {
    if (!searchParams) return;
    const tagParam = searchParams.get("tag");
    const categoryParam = searchParams.get("category");
    if (tagParam) {
      setSelectedTag(tagParam);
      setSelectedCategory("all");
      setSearchQuery("");
      setActiveLetter(null);
      setCurrentPage(1);
    }
    if (categoryParam) {
      setSelectedCategory(categoryParam);
      setSelectedTag("all");
      setSearchQuery("");
      setActiveLetter(null);
      setCurrentPage(1);
    }
  }, [searchParams]);

  const filteredTerms = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return initialTerms.filter((term) => {
      const matchesSearch =
        !query ||
        term.term.toLowerCase().includes(query) ||
        (term.shortDefinition || "").toLowerCase().includes(query) ||
        (term.aeoSummary || "").toLowerCase().includes(query);

      const firstChar = (term.term || "").trim().toUpperCase();
      const matchesLetter =
        !activeLetter ||
        (activeLetter === "0-9" ? /^[0-9]/.test(firstChar) : firstChar.startsWith(activeLetter));

      const matchesCategory = selectedCategory === "all" || term.category === selectedCategory;
      const matchesTag =
        selectedTag === "all" || (term.tags || []).includes(selectedTag) || term.category === selectedTag;

      return matchesSearch && matchesLetter && matchesCategory && matchesTag;
    });
  }, [initialTerms, searchQuery, activeLetter, selectedCategory, selectedTag]);

  /* Log searches that return nothing, so the admin can add those terms later. */
  useEffect(() => {
    const query = searchQuery.trim();
    if (query.length < 2 || filteredTerms.length > 0) return;
    const timer = setTimeout(() => {
      fetch("/api/glossary/gap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      }).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [searchQuery, filteredTerms.length]);

  const fuzzySuggestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (filteredTerms.length > 0 || query.length < 2) return [];
    const scored = initialTerms.map((term) => {
      const name = term.term.toLowerCase();
      let dist = 999;
      if (name.includes(query) || query.includes(name)) {
        dist = 0;
      } else {
        const words = name.split(/\s+/);
        dist = Math.min(
          getLevenshteinDistance(query, name),
          ...words.map((word) => getLevenshteinDistance(query, word))
        );
      }
      return { term, dist };
    });
    return scored
      .filter((item) => item.dist <= 3)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 4)
      .map((item) => item.term);
  }, [initialTerms, filteredTerms.length, searchQuery]);

  const totalPages = Math.ceil(filteredTerms.length / ITEMS_PER_PAGE) || 1;
  const currentItems = filteredTerms.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const resetFilters = () => {
    setSearchQuery("");
    setActiveLetter(null);
    setSelectedCategory("all");
    setSelectedTag("all");
    setCurrentPage(1);
  };

  return (
    <div className={`mx-auto max-w-6xl px-5 sm:px-6 ${embedded ? "pt-6 pb-10" : "py-10"}`}>
      {!embedded && (
      <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Glossary
        </span>
        <span className="chip">{initialTerms.length} terms</span>
        <span className="chip">{categories.length} categories</span>
        <Link href="/glossary/quiz" className="chip hover:border-brand-300 hover:text-brand-700">
          <Brain className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" /> Quiz
        </Link>
        <Link href="/glossary/study" className="chip hover:border-brand-300 hover:text-brand-700">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" /> Study mode
        </Link>
        <Link href="/glossary/bookmarks" className="chip hover:border-brand-300 hover:text-brand-700">
          <Bookmark className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" /> Saved terms
        </Link>
      </div>

      <h1 className="mt-4 max-w-3xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
        Plain answers for business and marketing words.
      </h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-7 text-slate-600">
        Find a term, read a short definition, see examples and related ideas. Each page has a
        direct answer for search engines and AI tools.
      </p>

      </>
      )}

      <div className="mt-7 relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(event) => {
            setSearchQuery(event.target.value);
            setCurrentPage(1);
          }}
          placeholder="Search for a term, such as SEO, value ladder or CPA..."
          className="field !rounded-2xl !py-3.5 !pl-12 text-[15px]"
        />
      </div>

      {children}

      {initialTerms.length === 0 ? (
        <div className="card mt-8 p-10 text-center">
          <HelpCircle className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">No glossary terms yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            An admin can add terms in the admin glossary page.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-8">
            <TermOfTheDay
              terms={initialTerms.map((term) => ({
                slug: term.slug,
                term: term.term,
                shortDefinition: term.shortDefinition || term.aeoSummary || "",
                category: term.category,
              }))}
            />
          </div>

          <section className="card mt-6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <BookOpen className="h-4 w-4 text-brand-500" aria-hidden="true" /> A to Z index
              </span>
              {activeLetter && (
                <button
                  onClick={() => {
                    setActiveLetter(null);
                    setCurrentPage(1);
                  }}
                  className="text-xs font-medium text-brand-600 hover:underline"
                >
                  Clear letter
                </button>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => {
                  setActiveLetter(null);
                  setCurrentPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeLetter === null
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All
              </button>
              {characters.map((char) => (
                <button
                  key={char}
                  onClick={() => {
                    setActiveLetter(char);
                    setCurrentPage(1);
                  }}
                  className={`min-w-[34px] rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                    activeLetter === char
                      ? "bg-brand-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {char === "0-9" ? "0-9" : char}
                </button>
              ))}
            </div>
          </section>

          <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <label className="label" htmlFor="glossary-category">
                Category
              </label>
              <select
                id="glossary-category"
                value={selectedCategory}
                onChange={(event) => {
                  setSelectedCategory(event.target.value);
                  setSelectedTag("all");
                  setCurrentPage(1);
                }}
                className="field max-w-sm"
              >
                <option value="all">All categories</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(selectedCategory !== "all" || selectedTag !== "all" || searchQuery || activeLetter) && (
                <button onClick={resetFilters} className="btn-secondary !py-2 text-[13px]">
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Reset filters
                </button>
              )}
              <span className="text-xs text-slate-500">
                Showing <strong className="text-slate-800">{filteredTerms.length}</strong> of{" "}
                {initialTerms.length} terms
              </span>
            </div>
          </div>

          <div className="mt-6">
            <TagCloud
              terms={initialTerms}
              activeTag={selectedTag}
              onSelectTag={(tag) => {
                setSelectedTag(tag);
                setCurrentPage(1);
              }}
            />
          </div>

          <div className="mt-8">
            {filteredTerms.length === 0 ? (
              <div className="card p-10 text-center">
                <HelpCircle className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-semibold text-slate-900">
                  No terms match &ldquo;{searchQuery || activeLetter || selectedTag}&rdquo;
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  The search is saved for the admin, so this term can be added next.
                </p>
                {fuzzySuggestions.length > 0 && (
                  <div className="mx-auto mt-5 max-w-lg rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Did you mean
                    </p>
                    <div className="mt-2 flex flex-wrap justify-center gap-2">
                      {fuzzySuggestions.map((suggestion) => (
                        <button
                          key={suggestion.slug}
                          onClick={() => {
                            setSearchQuery(suggestion.term);
                            setActiveLetter(null);
                            setCurrentPage(1);
                          }}
                          className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-brand-300 hover:text-brand-700"
                        >
                          {suggestion.term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <button onClick={resetFilters} className="btn-secondary mt-5">
                  Reset filters
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {currentItems.map((term) => (
                  <Link
                    key={term._id || term.id || term.slug}
                    href={`/glossary/${term.slug}`}
                    className="card group flex flex-col justify-between p-5 transition hover:border-brand-300 hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                          <Layers className="h-3 w-3" aria-hidden="true" /> {term.category || "General"}
                        </span>
                        {term.contentLevel && (
                          <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-semibold text-brand-700">
                            {term.contentLevel}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-3 text-lg font-semibold tracking-tight text-slate-900 group-hover:text-brand-700">
                        {term.term}
                      </h3>
                      <p className="mt-1.5 line-clamp-3 text-[13px] leading-6 text-slate-500">
                        {term.aeoSummary || term.shortDefinition || term.definition}
                      </p>
                      {(term.tags || []).length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {(term.tags || []).slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400"
                            >
                              <Tag className="h-2.5 w-2.5" aria-hidden="true" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                      Read the guide
                      <ChevronRight
                        className="h-4 w-4 text-brand-500 transition group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                onClick={() => setCurrentPage((page) => Math.max(page - 1, 1))}
                disabled={currentPage === 1}
                className="btn-secondary !py-2 text-[13px]"
              >
                Previous
              </button>
              <span className="chip">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((page) => Math.min(page + 1, totalPages))}
                disabled={currentPage === totalPages}
                className="btn-secondary !py-2 text-[13px]"
              >
                Next
              </button>
            </div>
          )}

          <div className="mt-12 flex flex-wrap gap-3">
            <Link href="/glossary/quiz" className="btn-primary">
              Test your knowledge <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/glossary/study" className="btn-secondary">
              Study saved terms
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

export default function GlossaryClient(props: GlossaryClientProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-5 py-16 text-center text-sm text-slate-500">
          Loading the glossary...
        </div>
      }
    >
      <GlossaryClientInner {...props} />
    </Suspense>
  );
}
