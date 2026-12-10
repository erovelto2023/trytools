import { planBook, type BookSettings } from "./book-plan";
import {
  MAZE_PAPERS,
  drawBookTitlePage,
  drawMazePage,
  drawSolutionPage,
} from "./render";

function fileBase(title: string): string {
  const name = title
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 50);
  return name || "maze-book";
}

/**
 * Build the whole interior as a print-ready PDF: title page, one maze per
 * right-hand page, an optional blank left page, then the answer pages.
 */
export async function downloadMazeBookPdf(
  settings: BookSettings,
  onProgress?: (done: number, total: number) => void
): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const plan = planBook(settings);
  const paper = MAZE_PAPERS[settings.paper];
  const doc = new jsPDF({
    unit: "in",
    format: [paper.width, paper.height],
    orientation: "portrait",
    compress: true,
  });
  doc.setProperties({
    title: settings.title.trim() || "Maze Book",
    author: settings.author.trim(),
    subject: "Printable maze book",
    creator: "TryTools Maze Maker",
  });

  const canvas = document.createElement("canvas");
  let pageNumber = 0;

  for (const page of plan.pages) {
    if (pageNumber > 0) doc.addPage([paper.width, paper.height], "portrait");
    pageNumber += 1;

    if (page.type === "title") {
      drawBookTitlePage(
        canvas,
        {
          paper: settings.paper,
          title: settings.title,
          author: settings.author,
          count: plan.mazes.length,
        },
        300
      );
    } else if (page.type === "maze") {
      const index = page.index ?? 0;
      const item = plan.mazes[index]!;
      drawMazePage(
        canvas,
        item.maze,
        {
          paper: settings.paper,
          title: `Maze ${index + 1}`,
          subtitle: item.caption,
          instructions: "",
          showMarkers: true,
          fill: settings.fill,
          texture: settings.texture,
        },
        { solution: false },
        300
      );
    } else if (page.type === "answers") {
      drawSolutionPage(
        canvas,
        page.entries ?? [],
        { paper: settings.paper, perPage: settings.answersPerPage },
        300
      );
    }

    /* A blank left page stays white. The rest go in as print images. */
    if (page.type !== "blank") {
      doc.addImage(
        canvas.toDataURL("image/jpeg", 0.88),
        "JPEG",
        0,
        0,
        paper.width,
        paper.height,
        undefined,
        "FAST"
      );
    }

    onProgress?.(pageNumber, plan.pages.length);
    /* Let the browser paint the progress before the next page. */
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  doc.save(`${fileBase(settings.title)}.pdf`);
}
