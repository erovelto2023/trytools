"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Bookmark,
  Zap,
  Trophy,
  HelpCircle,
} from "lucide-react";

interface Flashcard {
  term: string;
  slug: string;
  description: string;
  category: string;
}

export default function StudyModePage() {
  const [allTerms, setAllTerms] = useState<Flashcard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [masteredSlugs, setMasteredSlugs] = useState<string[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/glossary/all");
        const data = await res.json();
        const bookmarks: string[] = JSON.parse(localStorage.getItem("glossary-bookmarks") || "[]");
        const mastered: string[] = JSON.parse(localStorage.getItem("glossary-mastered") || "[]");
        setMasteredSlugs(mastered);
        const list = Array.isArray(data)
          ? data.filter((item: Flashcard) => bookmarks.includes(item.slug) || mastered.includes(item.slug))
          : [];
        setAllTerms(list);
      } catch (error) {
        console.error("Study mode failed to load:", error);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const toggleMastered = (slug: string) => {
    const updated = masteredSlugs.includes(slug)
      ? masteredSlugs.filter((item) => item !== slug)
      : [...masteredSlugs, slug];
    localStorage.setItem("glossary-mastered", JSON.stringify(updated));
    setMasteredSlugs(updated);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center text-sm font-semibold text-slate-500">
        Loading flashcards...
      </div>
    );
  }

  if (allTerms.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 text-center sm:px-6">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Bookmark className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
          Your study library is empty
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Bookmark terms or mark them as mastered on a term page. They will show here as
          flashcards.
        </p>
        <Link href="/glossary" className="btn-primary mt-5">
          Browse the glossary
        </Link>
      </div>
    );
  }

  const safeIndex = currentIndex % allTerms.length;
  const current = allTerms[safeIndex];
  const isMastered = masteredSlugs.includes(current.slug);
  const masteredInList = masteredSlugs.filter((slug) =>
    allTerms.some((item) => item.slug === slug)
  ).length;

  return (
    <div className="mx-auto max-w-2xl px-5 py-10 sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/glossary"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to the glossary
        </Link>
        <span className="chip">
          {safeIndex + 1} / {allTerms.length} terms
        </span>
      </div>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">Study mode</h1>
      <p className="mt-1 text-sm text-slate-500">Tap the card to flip it and see the meaning.</p>

      <div className="mt-6 flex min-h-[300px] cursor-pointer flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm transition hover:border-brand-300" onClick={() => setIsFlipped((value) => !value)}>
        {isFlipped ? (
          <>
            <span className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
              Definition
            </span>
            <p className="mt-3 text-lg font-medium leading-relaxed text-slate-800">
              {current.description}
            </p>
            <span className="mt-6 text-xs text-slate-400">Tap to see the term again</span>
          </>
        ) : (
          <>
            <HelpCircle className="h-8 w-8 text-slate-200" aria-hidden="true" />
            <span className="mt-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Glossary term
            </span>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {current.term}
            </h2>
            <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-amber-600">
              <Zap className="h-3.5 w-3.5" aria-hidden="true" /> Tap to reveal the definition
            </span>
          </>
        )}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        <button
          onClick={() => {
            setCurrentIndex((index) => (index > 0 ? index - 1 : allTerms.length - 1));
            setIsFlipped(false);
          }}
          className="card flex flex-col items-center gap-1.5 p-4 text-slate-600 transition hover:border-brand-300"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-semibold">Previous</span>
        </button>
        <button
          onClick={() => toggleMastered(current.slug)}
          className={`flex flex-col items-center gap-1.5 rounded-3xl border p-4 transition ${
            isMastered
              ? "border-emerald-500 bg-emerald-600 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-600"
          }`}
        >
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-semibold">{isMastered ? "Mastered" : "Mark mastered"}</span>
        </button>
        <button
          onClick={() => {
            setCurrentIndex((index) => (index < allTerms.length - 1 ? index + 1 : 0));
            setIsFlipped(false);
          }}
          className="card flex flex-col items-center gap-1.5 p-4 text-slate-600 transition hover:border-brand-300"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-semibold">Next</span>
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="card flex items-center justify-between p-4">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <RotateCcw className="h-4 w-4 text-blue-500" aria-hidden="true" /> Terms to review
          </span>
          <span className="text-xl font-semibold text-slate-900">
            {allTerms.length - masteredInList}
          </span>
        </div>
        <div className="card flex items-center justify-between p-4">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Trophy className="h-4 w-4 text-emerald-500" aria-hidden="true" /> Mastered
          </span>
          <span className="text-xl font-semibold text-slate-900">
            {allTerms.length ? Math.round((masteredInList / allTerms.length) * 100) : 0}%
          </span>
        </div>
      </div>

      <p className="mt-5 text-center text-xs text-slate-400">
        <Link href={`/glossary/${current.slug}`} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Open the full term page
        </Link>
      </p>
    </div>
  );
}
