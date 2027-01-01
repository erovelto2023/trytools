import Link from "next/link";
import { Activity } from "lucide-react";
import GlossaryManager from "@/components/admin/GlossaryManager";
import { getGlossarySearchGaps, listAllGlossaryTerms } from "@/lib/glossary";

export const dynamic = "force-dynamic";

export default async function AdminGlossaryPage() {
  let terms: Awaited<ReturnType<typeof listAllGlossaryTerms>> = [];
  let gaps: Awaited<ReturnType<typeof getGlossarySearchGaps>> = [];
  try {
    [terms, gaps] = await Promise.all([listAllGlossaryTerms(), getGlossarySearchGaps()]);
  } catch (error) {
    console.error("[admin/glossary] could not load data", error);
  }

  const categories = [...new Set(terms.map((term) => term.category || "General"))].sort();

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Glossary</h1>
          <p className="mt-1 text-sm text-slate-500">
            {terms.length} {terms.length === 1 ? "term" : "terms"} · write, import and publish
            glossary terms.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/glossary/health" className="btn-secondary">
            <Activity className="h-4 w-4" aria-hidden="true" /> Health
          </Link>
          <Link href="/glossary" className="btn-secondary">
            View public glossary
          </Link>
        </div>
      </div>

      <div className="mt-5">
        <GlossaryManager initialTerms={terms} initialGaps={gaps} categories={categories} />
      </div>
    </div>
  );
}
