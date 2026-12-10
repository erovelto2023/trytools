import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Tool } from "@/lib/tools";
import { planBadgeClass, plans, type PlanId } from "@/lib/plans";
import { defaultAccessFor, lowestPlanFor } from "@/lib/tool-permissions";
import { categoryStyle } from "@/lib/category-style";
import { ToolIcon } from "./ToolIcon";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function initialFor(name: string): string {
  const initial = name.trim().charAt(0).toUpperCase();
  return /^[A-Z]$/.test(initial) ? initial : "#";
}

function anchorFor(letter: string): string {
  return `letter-${letter === "#" ? "other" : letter}`;
}

function DirectoryRow({ tool, allowedPlans }: { tool: Tool; allowedPlans: PlanId[] }) {
  const required = lowestPlanFor(allowedPlans);
  const style = categoryStyle(tool.category);

  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-brand-200 hover:bg-brand-50/20"
    >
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
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-brand-500" />
    </Link>
  );
}

/** A complete A–Z directory of the tools in the current result set. */
export default function ToolLetterDirectory({
  tools,
  plansFor,
}: {
  tools: Tool[];
  /** Permission lookup, so restricted tools are labelled correctly. */
  plansFor?: (slug: string) => PlanId[];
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
  const availableLetters = new Map(orderedGroups.map(([letter, group]) => [letter, group.length]));

  return (
    <div className="mt-7">
      <nav
        aria-label="Browse tools by letter"
        className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-2"
      >
        {[...LETTERS, "#"].map((letter) => {
          const count = availableLetters.get(letter) ?? 0;
          if (letter === "#" && count === 0) return null;

          return count > 0 ? (
            <a
              key={letter}
              href={`#${anchorFor(letter)}`}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
            >
              {letter}
              <span className="text-[10px] font-medium text-slate-400">{count}</span>
            </a>
          ) : (
            <span
              key={letter}
              aria-disabled="true"
              className="inline-flex items-center rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-slate-300"
            >
              {letter}
            </span>
          );
        })}
      </nav>

      <div className="mt-8 space-y-10">
        {orderedGroups.map(([letter, group]) => (
          <section
            key={letter}
            id={anchorFor(letter)}
            className="scroll-mt-24 border-t border-slate-100 pt-5"
          >
            <div className="flex items-baseline gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{letter}</h2>
              <span className="text-[11px] font-medium text-slate-400">
                {group.length} {group.length === 1 ? "tool" : "tools"}
              </span>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {group.map((tool) => (
                <DirectoryRow
                  key={tool.slug}
                  tool={tool}
                  allowedPlans={plansFor ? plansFor(tool.slug) : defaultAccessFor(tool.slug)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
