import Link from "next/link";
import { ArrowUpRight, Lock } from "lucide-react";
import { toolOpenTarget, type Tool } from "@/lib/tools";
import { planBadgeClass, plans, type PlanId } from "@/lib/plans";
import { defaultAccessFor, lowestPlanFor } from "@/lib/tool-permissions";
import { getToolExportMapCached } from "@/lib/tool-access";
import { exportRuleFor, saveLimitFor, saveLimitLabel } from "@/lib/tool-exports";
import { categoryStyle } from "@/lib/category-style";
import { ToolIcon } from "./ToolIcon";

const CARD_CLASS =
  "group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-xl hover:shadow-slate-900/8 sm:p-5";

export default async function ToolCard({
  tool,
  allowedPlans,
}: {
  tool: Tool;
  /** Live permission matrix for this tool. Omit to use its built-in tier. */
  allowedPlans?: PlanId[];
}) {
  const access = allowedPlans ?? defaultAccessFor(tool.slug);
  const required = lowestPlanFor(access);
  const style = categoryStyle(tool.category);
  const exportMap = await getToolExportMapCached();
  const saveLimit = saveLimitFor(exportRuleFor(exportMap, tool.slug));
  const { href, newTab } = toolOpenTarget(tool);

  const body = (
    <>
      <span
        aria-hidden="true"
        className={`tt-wash pointer-events-none absolute inset-x-0 top-0 h-24 ${style.wash} opacity-60 transition duration-300 group-hover:opacity-100`}
      />

      <div className="relative flex items-start justify-between">
        <span
          className={`grid h-11 w-11 place-items-center rounded-xl bg-linear-to-br ${style.gradient} text-white shadow-sm shadow-slate-900/10 transition duration-200 group-hover:scale-105`}
        >
          <ToolIcon name={tool.icon} />
        </span>
        <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-slate-600" />
      </div>

      <h3 className="relative mt-4 text-[15px] font-semibold tracking-tight text-slate-900">{tool.name}</h3>
      <p className="relative mt-1.5 line-clamp-2 text-[13px] leading-5 text-slate-500">{tool.description}</p>
      {tool.difficulty && (
        <p className="relative mt-1 text-[11px] font-medium text-slate-400">
          {tool.difficulty}
          {tool.gameLength ? ` · ${tool.gameLength}` : ""}
        </p>
      )}

      <div className="relative mt-4 flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex w-fit rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${style.pill}`}>
          {tool.puzzleGroup ?? tool.cardGroup ?? tool.boardGroup ?? tool.category}
        </span>
        {required === null ? (
          <span className="inline-flex w-fit rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200 ring-inset">
            Unavailable
          </span>
        ) : required !== "free" ? (
          <span
            className={`inline-flex w-fit rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ring-inset ${planBadgeClass(required)}`}
          >
            {plans[required].name}
          </span>
        ) : null}
        {saveLimit && (
          <span
            className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200 ring-inset"
            title="You can use this tool. Saving a PDF or image needs more."
          >
            <Lock className="h-3 w-3" aria-hidden="true" />
            {saveLimitLabel(saveLimit)}
          </span>
        )}
      </div>
    </>
  );

  /* An app with its own page opens in a new tab, so it can use the whole window. */
  if (newTab) {
    return (
      <a href={href} target="_blank" rel="noreferrer" className={CARD_CLASS}>
        {body}
      </a>
    );
  }

  return (
    <Link href={href} className={CARD_CLASS}>
      {body}
    </Link>
  );
}
