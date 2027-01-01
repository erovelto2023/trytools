"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { CheckSquare, Square, Lock } from "lucide-react";

interface Props {
  slug: string;
  term: string;
  signedIn: boolean;
}

const KEY = "glossary-mastered";

export default function GlossaryProgressTracker({ slug, signedIn }: Props) {
  const isSignedIn = signedIn;
  const [mastered, setMastered] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    if (!isSignedIn) return;
    const saved: string[] = JSON.parse(localStorage.getItem(KEY) || "[]");
    setMastered(saved.includes(slug));
  }, [slug, isSignedIn]);

  const toggle = () => {
    if (!isSignedIn) {
      setShowPrompt(true);
      return;
    }
    const saved: string[] = JSON.parse(localStorage.getItem(KEY) || "[]");
    const updated = saved.includes(slug) ? saved.filter((s) => s !== slug) : [...saved, slug];
    localStorage.setItem(KEY, JSON.stringify(updated));
    setMastered(updated.includes(slug));
  };

  return (
    <div className="p-4 rounded-2xl border border-slate-200 bg-white">
      <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase mb-3">
        Your progress
      </p>
      <button
        onClick={toggle}
        className={`w-full py-2.5 px-4 rounded-xl font-bold flex items-center justify-center gap-2 text-sm transition-all ${
          mastered
            ? "bg-emerald-100 text-emerald-700 border border-emerald-300"
            : "bg-white border border-slate-200 text-slate-700 hover:border-emerald-400 hover:text-emerald-600"
        }`}
      >
        {mastered ? <CheckSquare size={16} /> : <Square size={16} />}
        {mastered ? "Mastered!" : "Mark as Mastered"}
      </button>

      {showPrompt && (
        <div className="mt-3 p-4 bg-amber-50 border border-amber-200 rounded-xl text-center">
          <Lock size={18} className="mx-auto text-amber-500 mb-2" />
          <p className="text-xs font-semibold text-amber-800 mb-2">
            Sign in to track your progress.
          </p>
          <Link
            href={`/login?next=/glossary/${slug}`}
            className="block w-full py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-lg text-xs"
          >
            Sign In Free
          </Link>
          <button
            onClick={() => setShowPrompt(false)}
            className="mt-1 text-[10px] text-amber-500 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
