import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Tool } from "@/lib/tools";
import { minimumPlanFor, planBadgeClass, plans } from "@/lib/plans";
import { ToolIcon } from "./ToolIcon";

export default function ToolCard({ tool }: { tool: Tool }) {
  const required = minimumPlanFor(tool.slug);

  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group relative flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
    >
      <div className="flex items-start justify-between">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-linear-to-br from-brand-50 to-violet-50 text-brand-600 ring-1 ring-brand-100/70 transition group-hover:from-brand-100 group-hover:to-violet-100">
          <ToolIcon name={tool.icon} />
        </span>
        <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-brand-500" />
      </div>
      <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-slate-900">{tool.name}</h3>
      <p className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-slate-500">{tool.description}</p>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex w-fit rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200/70 ring-inset">
          {tool.puzzleGroup ?? tool.cardGroup ?? tool.boardGroup ?? tool.category}
        </span>
        {required !== "free" && (
          <span
            className={`inline-flex w-fit rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${planBadgeClass(required)}`}
          >
            {plans[required].name}
          </span>
        )}
      </div>
    </Link>
  );
}
