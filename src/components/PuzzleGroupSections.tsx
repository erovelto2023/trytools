import ToolCard from "@/components/ToolCard";
import ToolGroupAccordion from "@/components/ToolGroupAccordion";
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
    <div className="mt-9 space-y-4">
      {PUZZLE_GROUPS.map((group) => {
        const grouped = puzzleToolsByGroup(group.name, tools);
        if (!grouped.length) return null;

        return (
          <ToolGroupAccordion
            key={group.slug}
            id={group.slug}
            name={group.name}
            count={grouped.length}
            unit="puzzle"
            description={group.description}
          >
            {grouped.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
            ))}
          </ToolGroupAccordion>
        );
      })}
    </div>
  );
}
