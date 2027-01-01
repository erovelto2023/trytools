import Link from "next/link";
import { ArrowLeft, BookOpen, CheckSquare, CircleHelp, Eye, Video } from "lucide-react";
import { getGlossaryHealthData } from "@/lib/glossary";

export const dynamic = "force-dynamic";

export default async function AdminGlossaryHealthPage() {
  let data: Awaited<ReturnType<typeof getGlossaryHealthData>> | null = null;
  try {
    data = await getGlossaryHealthData();
  } catch (error) {
    console.error("[admin/glossary/health]", error);
  }

  if (!data) {
    return (
      <div>
        <Link href="/admin/glossary" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to glossary
        </Link>
        <p className="mt-6 text-sm text-slate-500">Could not load glossary health data.</p>
      </div>
    );
  }

  return (
    <div>
      <Link href="/admin/glossary" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-brand-700">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to glossary
      </Link>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">Glossary health</h1>
      <p className="mt-1 text-sm text-slate-500">
        How much useful content each category has: videos, links, FAQs and checklists.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="card flex items-center justify-between p-4">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <BookOpen className="h-4 w-4 text-brand-500" aria-hidden="true" /> Terms
          </span>
          <span className="text-2xl font-semibold text-slate-900">{data.totalTerms}</span>
        </div>
        <div className="card flex items-center justify-between p-4">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Eye className="h-4 w-4 text-emerald-500" aria-hidden="true" /> Total views
          </span>
          <span className="text-2xl font-semibold text-slate-900">{data.totalViews}</span>
        </div>
      </div>

      {data.healthData.length === 0 ? (
        <div className="card mt-5 p-8 text-center text-sm text-slate-500">
          No glossary terms yet. Add terms in the admin glossary page.
        </div>
      ) : (
        <div className="card mt-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-100 text-[11px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-3 py-3 text-right">Terms</th>
                <th className="px-3 py-3">
                  <span className="inline-flex items-center gap-1">
                    <Video className="h-3.5 w-3.5" aria-hidden="true" /> Video
                  </span>
                </th>
                <th className="px-3 py-3">Links</th>
                <th className="px-3 py-3">
                  <span className="inline-flex items-center gap-1">
                    <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" /> FAQs
                  </span>
                </th>
                <th className="px-3 py-3">
                  <span className="inline-flex items-center gap-1">
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" /> Checklist
                  </span>
                </th>
                <th className="px-3 py-3 text-right">Views</th>
                <th className="px-4 py-3 text-right">Complete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.healthData.map((row) => (
                <tr key={row.category}>
                  <td className="px-4 py-3 font-medium text-slate-800">{row.category}</td>
                  <td className="px-3 py-3 text-right text-slate-600">{row.count}</td>
                  <td className="px-3 py-3 text-slate-600">{row.videoProgress}%</td>
                  <td className="px-3 py-3 text-slate-600">{row.linkProgress}%</td>
                  <td className="px-3 py-3 text-slate-600">{row.faqProgress}%</td>
                  <td className="px-3 py-3 text-slate-600">{row.checklistProgress}%</td>
                  <td className="px-3 py-3 text-right text-slate-600">{row.engagementScore}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {row.overallCompletion}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
