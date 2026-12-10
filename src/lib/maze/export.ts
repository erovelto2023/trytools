import type { Maze } from "./generate";
import { MAZE_PAPERS, renderMazePageCanvas, type MazePageSettings } from "./render";

/** Print and picture files for one maze. */

export type MazeExportSettings = MazePageSettings & {
  seed: number;
  /** Add a second page with the route drawn in. */
  answerKey: boolean;
};

function fileBase(settings: MazeExportSettings): string {
  const name = settings.title
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 40);
  return `${name || "maze"}-${settings.seed}`;
}

/** Download a print-ready PDF: the maze, then the answer key when it is on. */
export async function downloadMazePdf(maze: Maze, settings: MazeExportSettings): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const paper = MAZE_PAPERS[settings.paper];
  const doc = new jsPDF({
    unit: "in",
    format: [paper.width, paper.height],
    orientation: "portrait",
    compress: true,
  });
  doc.setProperties({
    title: settings.title.trim() || "Maze",
    subject: "Printable maze",
    creator: "TryTools Maze Maker",
  });

  const puzzle = renderMazePageCanvas(maze, settings, { solution: false }, 300);
  doc.addImage(
    puzzle.toDataURL("image/jpeg", 0.96),
    "JPEG",
    0,
    0,
    paper.width,
    paper.height,
    undefined,
    "FAST"
  );

  if (settings.answerKey) {
    doc.addPage([paper.width, paper.height], "portrait");
    const answer = renderMazePageCanvas(
      maze,
      settings,
      { solution: true, answerLabel: true },
      300
    );
    doc.addImage(
      answer.toDataURL("image/jpeg", 0.96),
      "JPEG",
      0,
      0,
      paper.width,
      paper.height,
      undefined,
      "FAST"
    );
  }

  doc.save(`${fileBase(settings)}.pdf`);
}

/** Download one page as a 300 DPI picture, for a listing or a thumbnail. */
export function downloadMazePng(
  maze: Maze,
  settings: MazeExportSettings,
  solution: boolean
): void {
  const canvas = renderMazePageCanvas(
    maze,
    settings,
    { solution, answerLabel: solution },
    300
  );
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileBase(settings)}${solution ? "-answer" : ""}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, "image/png");
}
