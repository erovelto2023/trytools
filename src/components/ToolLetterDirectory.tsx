import Link from "next/link";
import { ArrowUpRight, ChevronDown, Lock } from "lucide-react";
import { toolOpenTarget, type Tool } from "@/lib/tools";
import { planBadgeClass, plans, type PlanId } from "@/lib/plans";
import { saveLimitLabel, type SaveLimit } from "@/lib/tool-exports";
import { defaultAccessFor, lowestPlanFor } from "@/lib/tool-permissions";
import { categoryStyle } from "@/lib/category-style";
import { ToolIcon } from "./ToolIcon";

function initialFor(name: string): string {
  const initial = name.trim().charAt(0).toUpperCase();
  return /^[A-Z]$/.test(initial) ? initial : "#";
}

function DirectoryRow({
  tool,
  allowedPlans,
  saveLimit,
}: {
  tool: Tool;
  allowedPlans: PlanId[];
  saveLimit?: SaveLimit | null;
}) {
  const required = lowestPlanFor(allowedPlans);
  const style = categoryStyle(tool.category);
  const { href, newTab } = toolOpenTarget(tool);
  const rowClass =
    "group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-brand-200 hover:bg-brand-50/20";

  const body = (
    <>
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-linear-to-br ${style.gradient} text-white shadow-sm shadow-slate-900/10`}
      >
        <ToolIcon name={tool.icon} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-slate-800">{tool.name}</span>
        <span className="block truncate text-[11px] text-slate-400">
          {tool.puzzleGroup ?? tool.cardGroup ?? tool.boardGroup ?? tool.category}
        </span>
      </span>
      {required === null ? (
        <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-amber-200 ring-inset">
          Off
        </span>
      ) : required !== "free" ? (
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 ring-inset ${planBadgeClass(required)}`}
        >
          {plans[required].name}
        </span>
      ) : null}
      {saveLimit && (
        <span
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-amber-200 ring-inset"
          title={saveLimitLabel(saveLimit)}
        >
          <Lock className="h-3 w-3" aria-hidden="true" />
          <span className="hidden sm:inline">{saveLimitLabel(saveLimit)}</span>
          <span className="sr-only sm:hidden">{saveLimitLabel(saveLimit)}</span>
        </span>
      )}
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-brand-500" />
    </>
  );

  /* An app with its own page opens in a new tab. */
  return newTab ? (
    <a href={href} target="_blank" rel="noreferrer" className={rowClass}>
      {body}
    </a>
  ) : (
    <Link href={href} className={rowClass}>
      {body}
    </Link>
  );
}

/** Tools grouped by first letter. A long group folds away. */
export default function ToolLetterDirectory({
  tools,
  plansFor,
  limitsFor,
}: {
  tools: Tool[];
  /** Permission lookup, so restricted tools are labelled correctly. */
  plansFor?: (slug: string) => PlanId[];
  /** Saving lookup, so tools that need an account or Pro are marked. */
  limitsFor?: (slug: string) => SaveLimit | null;
}) {
  const groups = new Map<string, Tool[]>();

  [...tools]
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
    .forEach((tool) => {
      const letter = initialFor(tool.name);
      const group = groups.get(letter) ?? [];
      group.push(tool);
      groups.set(letter, group);
    });

  const orderedGroups = [...groups.entries()].sort(([a], [b]) => {
    if (a === "#") return 1;
    if (b === "#") return -1;
    return a.localeCompare(b);
  });

  return (
    <div className="mt-7 space-y-4">
      {orderedGroups.map(([letter, group]) => (
        <details
          key={letter}
          open={group.length <= 12}
          className="group rounded-2xl border border-slate-200 bg-white"
        >
          <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">{letter}</h2>
            <span className="text-[11px] font-medium text-slate-400">
              {group.length} {group.length === 1 ? "tool" : "tools"}
            </span>
            <ChevronDown
              aria-hidden="true"
              className="ml-auto h-4 w-4 text-slate-400 transition group-open:rotate-180"
            />
          </summary>

          <div className="grid gap-2 border-t border-slate-100 p-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.map((tool) => (
              <DirectoryRow
                key={tool.slug}
                tool={tool}
                allowedPlans={plansFor ? plansFor(tool.slug) : defaultAccessFor(tool.slug)}
                saveLimit={limitsFor ? limitsFor(tool.slug) : null}
              />
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
