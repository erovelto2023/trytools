import type { DesignSpec } from "../word-search/types";
import { pageSizeFor } from "../word-search/layout";
import { drawCardOpsPage } from "../cards/pdf";
import type { BoardSheet } from "./types";

export async function boardPdfBytes(job: { pages: BoardSheet[]; design: DesignSpec; title?: string }): Promise<ArrayBuffer> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const first = job.pages[0];
  const fallback = pageSizeFor(job.design);
  const pageW = first?.pageW ?? fallback.width;
  const pageH = first?.pageH ?? fallback.height;
  const doc = new JsPdf({
    unit: "in",
    format: [pageW, pageH],
    orientation: pageW > pageH ? "landscape" : "portrait",
    compress: true,
  });
  doc.setProperties({ title: job.title || "Game board", creator: "TryTools" });
  job.pages.forEach((sheet, index) => {
    const orientation = sheet.pageW > sheet.pageH ? "landscape" : "portrait";
    if (index > 0) doc.addPage([sheet.pageW, sheet.pageH], orientation);
    drawCardOpsPage(doc, sheet, job.design, true);
  });
  return doc.output("arraybuffer") as ArrayBuffer;
}

export async function downloadBoardPdf(job: { pages: BoardSheet[]; design: DesignSpec; title: string; fileName: string }): Promise<void> {
  const bytes = await boardPdfBytes(job);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = job.fileName.endsWith(".pdf") ? job.fileName : `${job.fileName}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
