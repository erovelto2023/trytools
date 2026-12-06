import type { DesignSpec } from "@/lib/word-search/types";
import type { BoardSheet } from "@/lib/boards/types";
import { CardOpsGroup } from "../cards/CardSheetArt";

/** Board pages share the card ops renderer, with the page painted behind them. */
export default function BoardPageArt({ page, design }: { page: BoardSheet; design: DesignSpec }) {
  return (
    <svg viewBox={`0 0 ${page.pageW} ${page.pageH}`} className="block h-auto w-full" role="img" aria-label={`${page.title || "Game board"} preview`}>
      <rect x={0} y={0} width={page.pageW} height={page.pageH} fill={design.background || "#ffffff"} />
      <CardOpsGroup ops={page.ops} design={design} />
    </svg>
  );
}
