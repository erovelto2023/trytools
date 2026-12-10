import ToolCard from "@/components/ToolCard";
import { PUZZLE_GROUPS } from "@/lib/puzzleGroups";
import { puzzleToolsByGroup, type Tool } from "@/lib/tools";
import { accessFor, type ToolAccessMap } from "@/lib/tool-permissions";

/** Renders the puzzle collections, each sorted alphabetically. */
export default function PuzzleGroupSections({
  tools,
  accessMap,
}: {
  tools: Tool[];
  accessMap: ToolAccessMap;
}) {
  return (
    <div className="mt-9 space-y-12">
      {PUZZLE_GROUPS.map((group) => {
        const grouped = puzzleToolsByGroup(group.name, tools);
        if (!grouped.length) return null;

        return (
          <section key={group.slug} id={group.slug} className="scroll-mt-24">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">{group.name}</h2>
              <span className="text-xs font-medium text-slate-400">
                {grouped.length} {grouped.length === 1 ? "puzzle" : "puzzles"}
              </span>
            </div>
            <p className="mt-2 text-[13px] leading-6 text-slate-500">{group.description}</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {grouped.map((tool) => (
                <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
