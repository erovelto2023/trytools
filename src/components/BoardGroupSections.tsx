import ToolCard from "@/components/ToolCard";
import ToolGroupAccordion from "@/components/ToolGroupAccordion";
import { BOARD_GROUPS } from "@/lib/boardGroups";
import { boardToolsByGroup, type Tool } from "@/lib/tools";
import { accessFor, type ToolAccessMap } from "@/lib/tool-permissions";

/** Renders the game-board collections, each sorted alphabetically. */
export default function BoardGroupSections({
  tools,
  accessMap,
}: {
  tools: Tool[];
  accessMap: ToolAccessMap;
}) {
  return (
    <div className="mt-9 space-y-4">
      {BOARD_GROUPS.map((group) => {
        const grouped = boardToolsByGroup(group.name, tools);
        if (!grouped.length) return null;

        return (
          <ToolGroupAccordion
            key={group.slug}
            id={group.slug}
            name={group.name}
            count={grouped.length}
            unit="maker"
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
