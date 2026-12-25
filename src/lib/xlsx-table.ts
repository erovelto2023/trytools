import JSZip from "jszip";
import { parseTable, tableFromMatrix, type Table } from "./seller-tools";

function decodeXml(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function textFrom(xml: string): string {
  const parts: string[] = [];
  for (const match of xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)) {
    parts.push(decodeXml(match[1]));
  }
  return parts.join("");
}

function columnIndex(ref: string): number {
  const letters = /^([A-Z]+)/i.exec(ref)?.[1]?.toUpperCase() ?? "A";
  let index = 0;
  for (const letter of letters) index = index * 26 + (letter.charCodeAt(0) - 64);
  return Math.max(0, index - 1);
}

function parseSheet(xml: string, shared: string[]): string[][] {
  const matrix: string[][] = [];
  for (const rowMatch of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    let nextColumn = 0;
    for (const cellMatch of rowMatch[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1] ?? "";
      const body = cellMatch[2] ?? "";
      const ref = /\br="([^"]+)"/.exec(attrs)?.[1] ?? "";
      const type = /\bt="([^"]+)"/.exec(attrs)?.[1] ?? "";
      const column = ref ? columnIndex(ref) : nextColumn;
      nextColumn = column + 1;
      let value = "";
      if (type === "s") {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1]?.trim();
        value = raw !== undefined ? shared[Number(raw)] ?? "" : "";
      } else if (type === "inlineStr") {
        value = textFrom(body);
      } else {
        const raw = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
        value = decodeXml(raw);
      }
      row[column] = value.trim();
    }
    matrix.push(Array.from({ length: row.length }, (_, index) => row[index] ?? ""));
  }
  return matrix;
}

/** Reads the first sheet of an .xlsx file into a simple table. */
export async function readXlsxTable(data: ArrayBuffer): Promise<Table> {
  const zip = await JSZip.loadAsync(data);
  const sharedFile = zip.file("xl/sharedStrings.xml");
  const shared: string[] = [];
  if (sharedFile) {
    const sharedXml = await sharedFile.async("string");
    for (const match of sharedXml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      shared.push(textFrom(match[1]));
    }
  }

  const sheetNames = Object.keys(zip.files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort((a, b) => {
      const numberA = Number(/(\d+)/.exec(a)?.[1] ?? 0);
      const numberB = Number(/(\d+)/.exec(b)?.[1] ?? 0);
      return numberA - numberB;
    });
  const first = sheetNames[0];
  if (!first) throw new Error("No worksheet found in this Excel file.");
  const sheetXml = await zip.file(first)!.async("string");
  return tableFromMatrix(parseSheet(sheetXml, shared));
}

export async function readSpreadsheet(file: File): Promise<Table> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx")) {
    return readXlsxTable(await file.arrayBuffer());
  }
  if (name.endsWith(".xls")) {
    throw new Error("Old .xls files are not supported. Save the file as .xlsx or CSV, then try again.");
  }
  return parseTable(await file.text());
}
