"use client";

import { BookOpen, ExternalLink } from "lucide-react";

/** The author's book on Amazon. */
export const AUTHOR_BOOK_URL = "https://link.amazon/B031VjUng";

/** The habit tools that show the author's book link. */
export const AUTHOR_BOOK_SLUGS = [
  "habit-quiz",
  "habit-breaker",
  "habit-swaps",
  "bad-eating-habits-list",
  "habit-sorter",
  "habit-poster",
  "habit-tracker",
  "hunger-check",
  "habit-cost-calculator",
  "habit-symptom-checker",
  "habit-risk-snapshot",
  "kids-eating-habits",
  "pregnancy-eating-habits",
  "habit-presentation",
  "athletes-eating-habits",
];

/** A small card under a habit tool that links to the author's book. */
export default function AuthorBook() {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-amber-900">A book by the author</p>
          <p className="text-[12px] leading-5 text-amber-800">
            Read the book on Amazon for the full habit-breaking plan.
          </p>
        </div>
      </div>
      <a
        href={AUTHOR_BOOK_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Read the book on Amazon"
        className="btn-primary !px-3.5 !py-2 text-[12px]"
      >
        See the book on Amazon
        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </div>
  );
}
