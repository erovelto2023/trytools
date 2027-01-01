import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Brain } from "lucide-react";
import { listPublishedTerms } from "@/lib/glossary";
import GlossaryQuizClient from "./GlossaryQuizClient";

export const metadata: Metadata = {
  title: "Glossary quiz — test your business terms",
  description: "A short multiple-choice quiz built from the TryTools glossary.",
  alternates: { canonical: "/glossary/quiz" },
};

export const dynamic = "force-dynamic";

export default async function GlossaryQuizPage() {
  let terms: Awaited<ReturnType<typeof listPublishedTerms>> = [];
  try {
    terms = await listPublishedTerms();
  } catch (error) {
    console.error("[glossary] quiz could not load terms", error);
  }

  const quizTerms = terms
    .filter((term) => Boolean(term.shortDefinition && term.shortDefinition.trim()))
    .map((term) => ({
      slug: term.slug,
      term: term.term,
      shortDefinition: term.shortDefinition,
      category: term.category,
      contentLevel: term.contentLevel,
    }));

  return (
    <div className="mx-auto max-w-2xl px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold tracking-wider text-brand-700 uppercase ring-1 ring-brand-200 ring-inset">
          <Brain className="h-3.5 w-3.5" aria-hidden="true" /> Glossary quiz
        </span>
        <Link
          href="/glossary"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-brand-700"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to the glossary
        </Link>
      </div>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">
        Test your glossary knowledge
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Pick the correct meaning for each term. The quiz uses 10 random terms from the glossary.
      </p>

      <div className="mt-6">
        <GlossaryQuizClient terms={quizTerms} />
      </div>
    </div>
  );
}
