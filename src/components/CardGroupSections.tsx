import ToolCard from "@/components/ToolCard";
import ToolGroupAccordion from "@/components/ToolGroupAccordion";
import { CARD_GROUPS } from "@/lib/cardGroups";
import { cardToolsByGroup, type Tool } from "@/lib/tools";
import { accessFor, type ToolAccessMap } from "@/lib/tool-permissions";

/** Renders the card-generator collections, each sorted alphabetically. */
export default function CardGroupSections({
  tools,
  accessMap,
}: {
  tools: Tool[];
  accessMap: ToolAccessMap;
}) {
  return (
    <div className="mt-9 space-y-4">
      {CARD_GROUPS.map((group) => {
        const grouped = cardToolsByGroup(group.name, tools);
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
