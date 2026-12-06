import type { DesignSpec } from "../word-search/types";
import { configForBoard } from "./tools";
import type { BoardSheet, BoardSnapshot } from "./types";

/**
 * Builds a board's sheets for a book page. The book owns the page border,
 * background and footer, so the board page shell leaves those off and only
 * contributes its own title, rules and board geometry.
 */
export function buildBoardBookSheets(snapshot: BoardSnapshot, design: DesignSpec): BoardSheet[] | null {
  const config = configForBoard(snapshot.tool);
  if (!config) return null;
  const pageDesign: DesignSpec = {
    ...design,
    border: "none",
    footerText: "",
    pageNumbers: false,
  };
  try {
    const build = config.build(snapshot.spec, pageDesign);
    return build.sheets.length ? build.sheets : null;
  } catch {
    return null;
  }
}
