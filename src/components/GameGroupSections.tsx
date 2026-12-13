import ToolCard from "@/components/ToolCard";
import ToolGroupAccordion from "@/components/ToolGroupAccordion";
import { GAME_GROUPS } from "@/lib/gameGroups";
import { gameToolsByGroup, type Tool } from "@/lib/tools";
import { accessFor, type ToolAccessMap } from "@/lib/tool-permissions";

/** Renders the games as "Play now" and "Build a game". */
export default function GameGroupSections({
  tools,
  accessMap,
}: {
  tools: Tool[];
  accessMap: ToolAccessMap;
}) {
  return (
    <div className="mt-9 space-y-4">
      {GAME_GROUPS.map((group) => {
        const grouped = gameToolsByGroup(group.name, tools);
        if (!grouped.length) return null;

        return (
          <ToolGroupAccordion
            key={group.slug}
            id={group.slug}
            name={group.name}
            count={grouped.length}
            unit="game"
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
