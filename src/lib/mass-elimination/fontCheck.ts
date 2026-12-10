import type { MassCustomFont } from "./types";

const TRUETYPE_MAGIC = 0x00010000;
const TRUE_MAGIC = 0x74727565;
const OTTO_MAGIC = 0x4f54544f;
const WOFF_MAGIC = 0x774f4646;
const WOFF2_MAGIC = 0x774f4632;

function decodeBase64(base64: string): Uint8Array | null {
  try {
    if (typeof atob === "function") {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }
      return bytes;
    }
    return new Uint8Array(Buffer.from(base64, "base64"));
  } catch {
    return null;
  }
}

type FontTables = Map<string, { offset: number; length: number }>;

function readTables(bytes: Uint8Array): FontTables | null {
  if (bytes.length < 12) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint16(4);
  if (count === 0 || count > 200) return null;
  const tables: FontTables = new Map();
  for (let index = 0; index < count; index += 1) {
    const entry = 12 + index * 16;
    if (entry + 16 > bytes.length) return null;
    const tag = String.fromCharCode(
      bytes[entry]!,
      bytes[entry + 1]!,
      bytes[entry + 2]!,
      bytes[entry + 3]!
    );
    const offset = view.getUint32(entry + 8);
    const length = view.getUint32(entry + 12);
    if (offset + length > bytes.length) return null;
    tables.set(tag, { offset, length });
  }
  return tables;
}

/** The PDF needs a Unicode cmap to turn text into glyphs. */
function hasUnicodeCmap(bytes: Uint8Array, tables: FontTables): boolean {
  const cmap = tables.get("cmap");
  if (!cmap) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (cmap.offset + 4 > bytes.length) return false;
  const count = view.getUint16(cmap.offset + 2);
  for (let index = 0; index < count; index += 1) {
    const record = cmap.offset + 4 + index * 8;
    if (record + 8 > bytes.length) return false;
    const platform = view.getUint16(record);
    const encoding = view.getUint16(record + 2);
    if (platform === 0) return true;
    if (platform === 3 && (encoding === 1 || encoding === 10)) return true;
  }
  return false;
}

/** Results per font object, so a page redraw does not read the file again. */
const checkedFonts = new WeakMap<MassCustomFont, string | null>();

/** A short reason why the PDF cannot use this font, or null when it can. */
export function pageFontProblem(font: MassCustomFont): string | null {
  if (checkedFonts.has(font)) return checkedFonts.get(font) ?? null;
  const problem = findFontProblem(font);
  checkedFonts.set(font, problem);
  return problem;
}

function findFontProblem(font: MassCustomFont): string | null {
  if (/\.otf$/i.test(font.fileName)) {
    return "OpenType (.otf) files do not print in the PDF.";
  }
  const comma = font.src.indexOf(",");
  if (comma < 0) return "The font file has no data.";
  const bytes = decodeBase64(font.src.slice(comma + 1));
  if (!bytes || bytes.length < 12) return "The font file is not readable.";
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = view.getUint32(0);
  if (magic === OTTO_MAGIC) return "OpenType (.otf) files do not print in the PDF.";
  if (magic === WOFF_MAGIC || magic === WOFF2_MAGIC) {
    return "Web font files do not print in the PDF.";
  }
  if (magic !== TRUETYPE_MAGIC && magic !== TRUE_MAGIC) {
    return "The file is not a TrueType font.";
  }
  const tables = readTables(bytes);
  if (!tables) return "The font file is damaged.";
  for (const tag of ["cmap", "glyf", "loca", "head", "hhea", "hmtx", "maxp"]) {
    if (!tables.has(tag)) return "The font has no outline data for print.";
  }
  if (!hasUnicodeCmap(bytes, tables)) return "The font has no Unicode character map.";
  return null;
}

/** Names of the fonts that cannot print. */
export function pageFontProblems(fonts: MassCustomFont[]): string[] {
  return fonts.filter((font) => pageFontProblem(font) !== null).map((font) => font.name);
}
