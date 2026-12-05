// Context-document text extraction. Text files are decoded directly; .docx is a
// ZIP whose word/document.xml holds the text, so it works without dependencies.
import path from "node:path";
import { readZipEntry } from "./zip.js";

const DOCX = "docx";
const BLOCKED = {
  pdf: "PDF isn't parsed locally — paste the text, or save the document as .docx",
  doc: "Old .doc files aren't parsed — save it as .docx first",
  xlsx: "Spreadsheets aren't parsed — export the relevant sheet as CSV",
  pptx: "Slides aren't parsed — paste the slide notes you need",
  zip: "ZIP archives aren't parsed — attach the document itself",
  png: "Images aren't parsed — paste the text you need",
  jpg: "Images aren't parsed — paste the text you need",
  jpeg: "Images aren't parsed — paste the text you need",
};

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decodeEntities = (value) =>
  value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code.startsWith("#x") || code.startsWith("#X")) return String.fromCharCode(parseInt(code.slice(2), 16));
    if (code.startsWith("#")) return String.fromCharCode(Number(code.slice(1)));
    return ENTITIES[code.toLowerCase()] ?? match;
  });

function docxXml(buffer) {
  const entry = readZipEntry(buffer, "word/document.xml");
  if (!entry) throw new Error("That .docx couldn't be read — it may be corrupted or password-protected.");
  return entry.toString("utf8");
}

export function docxToText(buffer) {
  const xml = docxXml(buffer);
  return decodeEntities(
    xml
      .replace(/<w:tab[^>]*\/>/g, "\t")
      .replace(/<w:br[^>]*\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<w:tc[^>]*>/g, " | ")
      .replace(/<[^>]+>/g, "")
  )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Manuscripts need paragraph boundaries, not one line per Word paragraph. Keep
// blank lines between paragraphs and carry common heading styles across as
// Markdown markers so chapter detection works even when the text has no
// literal "Chapter" line.
export function docxToManuscript(buffer) {
  const xml = docxXml(buffer);
  const paragraphs = xml.match(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g) || [];
  const output = [];

  for (const paragraph of paragraphs) {
    const style = (paragraph.match(/<w:pStyle[^>]*w:val="([^"]+)"/) || [])[1] || "";
    const text = decodeEntities(
      paragraph
        .replace(/<w:tab[^>]*\/>/g, "\t")
        .replace(/<w:br[^>]*\/>/g, "\n")
        .replace(/<[^>]+>/g, "")
    )
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    if (!text) continue;

    const key = style.toLowerCase().replace(/[\s_-]+/g, "");
    if (key === "title") output.push(`# ${text}`);
    else if (key === "heading1") output.push(`## ${text}`);
    else if (key === "heading2") output.push(`### ${text}`);
    else output.push(text);
  }

  return output.join("\n\n");
}

export function extractDocument(name, buffer) {
  const ext = path.extname(String(name || "")).slice(1).toLowerCase();
  if (ext === DOCX) return docxToText(buffer);
  if (BLOCKED[ext]) throw new Error(`.${ext} can't be read locally. ${BLOCKED[ext]}.`);
  const text = buffer.toString("utf8");
  if (text.includes("\u0000")) throw new Error("That file looks binary — use TXT, MD, CSV, JSON, HTML or DOCX.");
  return text;
}
