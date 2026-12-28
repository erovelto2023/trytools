/**
 * Book Studio export: Markdown, plain text, print-ready PDF and EPUB.
 * Pure helpers with no React or browser imports so the same code runs in
 * the page and in node tests. PDF uses jsPDF and EPUB uses JSZip; both are
 * loaded only when a file is built.
 */
import type { jsPDF } from "jspdf";
import type { OutlineCard } from "../book-bible/engine.ts";
import { bookLabel, countWords, type Book } from "./engine.ts";

export type ExportFormat = "markdown" | "text" | "pdf" | "epub";

export type ExportScope = { kind: "book" } | { kind: "chapter"; chapterId: string };

/** One chapter with text, in Book Bible outline order. */
export type ExportChapter = {
  id: string;
  /** Position in the Book Bible outline, starting at 1. */
  number: number;
  /** Trimmed outline card title. Empty when the card has no title. */
  title: string;
  /** Heading for the chapter: the card title, or "Chapter N" when untitled. */
  heading: string;
  /** Chapter text with line endings fixed and the edges trimmed. */
  text: string;
};

export type BookExport = {
  bookId: string;
  title: string;
  author: string;
  scope: "book" | "chapter";
  chapters: ExportChapter[];
  words: number;
};

const EXPORT_EXTENSIONS: Record<ExportFormat, string> = {
  markdown: "md",
  text: "txt",
  pdf: "pdf",
  epub: "epub",
};

/** Chapters with text, in outline order. Empty chapters are skipped. */
export function collectExportChapters(
  book: Book,
  cards: Pick<OutlineCard, "id" | "title">[]
): ExportChapter[] {
  const byId = new Map(book.chapters.map((chapter) => [chapter.id, chapter]));
  const chapters: ExportChapter[] = [];
  cards.forEach((card, index) => {
    const text = byId.get(card.id)?.text.replace(/\r\n?/g, "\n").trim() ?? "";
    if (!text) return;
    const number = index + 1;
    const title = card.title.trim();
    chapters.push({
      id: card.id,
      number,
      title,
      heading: title || `Chapter ${number}`,
      text,
    });
  });
  return chapters;
}

/** Builds the export document for the whole book or one chapter. Returns null when nothing has text. */
export function createBookExport(
  book: Book,
  cards: Pick<OutlineCard, "id" | "title">[],
  scope: ExportScope
): BookExport | null {
  const all = collectExportChapters(book, cards);
  let chapters = all;
  if (scope.kind === "chapter") {
    const found = all.find((chapter) => chapter.id === scope.chapterId);
    if (!found) return null;
    chapters = [found];
  }
  if (chapters.length === 0) return null;
  return {
    bookId: book.id,
    title: bookLabel(book),
    author: book.author.trim(),
    scope: scope.kind,
    chapters,
    words: chapters.reduce((sum, chapter) => sum + countWords(chapter.text), 0),
  };
}

function buildDocument(doc: BookExport, markdown: boolean): string {
  const heading = (text: string, level: 1 | 2) => (markdown ? `${level === 1 ? "#" : "##"} ${text}` : text);
  const parts: string[] = [];
  if (doc.scope === "book") {
    parts.push(heading(doc.title, 1));
    if (doc.author) parts.push(`By ${doc.author}`);
    for (const chapter of doc.chapters) {
      parts.push(heading(chapter.heading, 2));
      parts.push(chapter.text);
    }
  } else {
    const chapter = doc.chapters[0];
    parts.push(heading(chapter.heading, 1));
    parts.push(`From ${doc.title}${doc.author ? ` by ${doc.author}` : ""}`);
    parts.push(chapter.text);
  }
  return `${parts.join("\n\n")}\n`;
}

export function buildMarkdown(doc: BookExport): string {
  return buildDocument(doc, true);
}

export function buildPlainText(doc: BookExport): string {
  return buildDocument(doc, false);
}

function slugify(value: string, fallback: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return slug || fallback;
}

/** Download file name, such as "the-small-bakery-handbook.pdf" or "the-small-bakery-handbook-the-empty-shop.md". */
export function exportFileName(doc: BookExport, format: ExportFormat): string {
  const extension = EXPORT_EXTENSIONS[format];
  const bookPart = slugify(doc.title, "book");
  if (doc.scope === "book") return `${bookPart}.${extension}`;
  const chapterPart = slugify(doc.chapters[0]?.heading ?? "", "chapter");
  const base = `${bookPart}-${chapterPart}`.slice(0, 80).replace(/-+$/g, "");
  return `${base}.${extension}`;
}

/* ------------------------------------------------------------------ */
/* Print-ready PDF                                                     */
/* ------------------------------------------------------------------ */

const PDF_LAYOUT = {
  pageW: 595.28,
  pageH: 841.89,
  margin: 72,
  top: 72,
  bottom: 72,
  bodySize: 11.5,
  bodyLine: 17.25,
  paragraphGap: 8,
  footerY: 40,
} as const;

const PDF_TEXT: [number, number, number] = [24, 24, 27];
const PDF_MUTED: [number, number, number] = [100, 116, 139];
const PDF_FOOTER: [number, number, number] = [90, 90, 96];

function drawTitlePage(pdf: jsPDF, doc: BookExport): void {
  const contentW = PDF_LAYOUT.pageW - PDF_LAYOUT.margin * 2;
  const centerX = PDF_LAYOUT.pageW / 2;
  let y = PDF_LAYOUT.pageH * 0.3;

  pdf.setFont("times", "bold");
  pdf.setFontSize(30);
  pdf.setTextColor(...PDF_TEXT);
  for (const line of pdf.splitTextToSize(doc.title, contentW) as string[]) {
    pdf.text(line, centerX, y, { align: "center" });
    y += 38;
  }
  y += 6;
  pdf.setDrawColor(60, 60, 66);
  pdf.setLineWidth(0.75);
  pdf.line(centerX - 60, y, centerX + 60, y);
  y += 36;
  if (doc.author) {
    pdf.setFont("times", "normal");
    pdf.setFontSize(14);
    pdf.text(doc.author, centerX, y, { align: "center" });
  }
}

/** A4 PDF with a title page for the whole book, chapter page breaks and page numbers. */
export async function buildBookPdf(doc: BookExport): Promise<Uint8Array> {
  const { jsPDF: JsPdf } = await import("jspdf");
  const pdf = new JsPdf({ unit: "pt", format: "a4", compress: true });
  pdf.setProperties({ title: doc.title, author: doc.author, creator: "TryTools Book Studio" });

  const contentW = PDF_LAYOUT.pageW - PDF_LAYOUT.margin * 2;
  const textBottom = PDF_LAYOUT.pageH - PDF_LAYOUT.bottom;

  if (doc.scope === "book") drawTitlePage(pdf, doc);

  doc.chapters.forEach((chapter, index) => {
    if (doc.scope === "book" || index > 0) pdf.addPage();
    let y = PDF_LAYOUT.top + 30;

    if (chapter.title) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(...PDF_MUTED);
      pdf.text(`CHAPTER ${chapter.number}`, PDF_LAYOUT.margin, y);
      y += 30;
      pdf.setFont("times", "bold");
      pdf.setFontSize(22);
      pdf.setTextColor(...PDF_TEXT);
      for (const line of pdf.splitTextToSize(chapter.title, contentW) as string[]) {
        pdf.text(line, PDF_LAYOUT.margin, y);
        y += 30;
      }
    } else {
      pdf.setFont("times", "bold");
      pdf.setFontSize(22);
      pdf.setTextColor(...PDF_TEXT);
      pdf.text(chapter.heading, PDF_LAYOUT.margin, y);
      y += 34;
    }
    y += 18;

    pdf.setFont("times", "normal");
    pdf.setFontSize(PDF_LAYOUT.bodySize);
    pdf.setTextColor(...PDF_TEXT);
    const paragraphs = chapter.text
      .split(/\n+/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean);
    for (const paragraph of paragraphs) {
      const lines = pdf.splitTextToSize(paragraph, contentW) as string[];
      for (const line of lines) {
        if (y + PDF_LAYOUT.bodyLine > textBottom) {
          pdf.addPage();
          y = PDF_LAYOUT.top;
        }
        pdf.text(line, PDF_LAYOUT.margin, y);
        y += PDF_LAYOUT.bodyLine;
      }
      y += PDF_LAYOUT.paragraphGap;
    }
  });

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    if (doc.scope === "book" && page === 1) continue;
    pdf.setPage(page);
    pdf.setFont("times", "normal");
    pdf.setFontSize(9.5);
    pdf.setTextColor(...PDF_FOOTER);
    pdf.text(String(page), PDF_LAYOUT.pageW / 2, PDF_LAYOUT.pageH - PDF_LAYOUT.footerY, { align: "center" });
  }
  pdf.setPage(1);

  return new Uint8Array(pdf.output("arraybuffer"));
}

/* ------------------------------------------------------------------ */
/* EPUB 3                                                              */
/* ------------------------------------------------------------------ */

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function epubParagraphs(text: string): string {
  return text
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph, index) => `      <p${index === 0 ? ' class="first"' : ""}>${escapeXml(paragraph)}</p>`)
    .join("\n");
}

function xhtmlDocument(title: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeXml(title)}</title>
    <link rel="stylesheet" type="text/css" href="style.css" />
  </head>
  <body>
${body}
  </body>
</html>
`;
}

const EPUB_STYLE = `body { margin: 5%; font-family: Georgia, "Times New Roman", serif; line-height: 1.5; }
h1 { font-size: 1.6em; line-height: 1.25; margin: 1.4em 0 0.8em; text-align: center; }
p { margin: 0; text-indent: 1.25em; }
p.first { text-indent: 0; }
p.chapter-number { margin: 1.6em 0 0.2em; text-align: center; font-family: sans-serif; font-size: 0.8em; letter-spacing: 0.12em; text-transform: uppercase; text-indent: 0; color: #555; }
p.chapter-number + h1 { margin-top: 0.2em; }
section.titlepage { margin-top: 25%; text-align: center; }
section.titlepage h1 { font-size: 2em; margin-bottom: 0.6em; }
section.titlepage p.byline { text-indent: 0; font-size: 1.1em; }
`;

const EPUB_CONTAINER = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`;

function epubChapterBody(chapter: ExportChapter): string {
  const heading = chapter.title
    ? `      <p class="chapter-number">Chapter ${chapter.number}</p>\n      <h1>${escapeXml(chapter.title)}</h1>`
    : `      <h1>${escapeXml(chapter.heading)}</h1>`;
  return `    <section epub:type="chapter">
${heading}
${epubParagraphs(chapter.text)}
    </section>`;
}

function epubNav(doc: BookExport): string {
  const links = doc.chapters
    .map((chapter, index) => `        <li><a href="chapter-${index + 1}.xhtml">${escapeXml(chapter.heading)}</a></li>`)
    .join("\n");
  return xhtmlDocument(
    "Contents",
    `    <nav epub:type="toc" id="toc">
      <h1>Contents</h1>
      <ol>
${links}
      </ol>
    </nav>`
  );
}

function epubPackage(doc: BookExport, modified: string): string {
  const chapterItems = doc.chapters
    .map(
      (_, index) =>
        `    <item id="chapter-${index + 1}" href="chapter-${index + 1}.xhtml" media-type="application/xhtml+xml" />`
    )
    .join("\n");
  const chapterRefs = doc.chapters
    .map((_, index) => `    <itemref idref="chapter-${index + 1}" />`)
    .join("\n");
  const identifier =
    doc.scope === "book"
      ? `urn:trytools:book-studio:${encodeURIComponent(doc.bookId)}`
      : `urn:trytools:book-studio:${encodeURIComponent(doc.bookId)}:chapter:${encodeURIComponent(doc.chapters[0].id)}`;
  const creator = doc.author ? `    <dc:creator>${escapeXml(doc.author)}</dc:creator>\n` : "";
  const titleItem =
    doc.scope === "book"
      ? `    <item id="titlepage" href="title.xhtml" media-type="application/xhtml+xml" />\n`
      : "";
  const titleRef = doc.scope === "book" ? `    <itemref idref="titlepage" />\n` : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="book-id">${escapeXml(identifier)}</dc:identifier>
    <dc:title>${escapeXml(doc.title)}</dc:title>
    <dc:language>en</dc:language>
${creator}    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav" />
    <item id="css" href="style.css" media-type="text/css" />
${titleItem}${chapterItems}
  </manifest>
  <spine>
${titleRef}${chapterRefs}
  </spine>
</package>
`;
}

/** EPUB 3 file as zip bytes. The mimetype entry comes first and is not compressed. */
export async function buildEpub(doc: BookExport, now: Date = new Date()): Promise<Uint8Array> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file("META-INF/container.xml", EPUB_CONTAINER);

  const modified = now.toISOString().replace(/\.\d{3}Z$/, "Z");
  zip.file("OEBPS/content.opf", epubPackage(doc, modified));
  zip.file("OEBPS/nav.xhtml", epubNav(doc));
  zip.file("OEBPS/style.css", EPUB_STYLE);

  if (doc.scope === "book") {
    const titleBody = `    <section epub:type="titlepage" class="titlepage">
      <h1>${escapeXml(doc.title)}</h1>
${doc.author ? `      <p class="byline">By ${escapeXml(doc.author)}</p>\n` : ""}    </section>`;
    zip.file("OEBPS/title.xhtml", xhtmlDocument(doc.title, titleBody));
  }

  doc.chapters.forEach((chapter, index) => {
    zip.file(`OEBPS/chapter-${index + 1}.xhtml`, xhtmlDocument(chapter.heading, epubChapterBody(chapter)));
  });

  const buffer = await zip.generateAsync({
    type: "arraybuffer",
    mimeType: "application/epub+zip",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  return new Uint8Array(buffer);
}
