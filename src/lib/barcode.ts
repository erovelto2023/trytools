/**
 * Barcode encoders for EAN-13, UPC-A and Code 39. Pure functions that return
 * module patterns or printable SVG, so the same code runs in tests.
 */

export type BarcodeSymbology = "ean13" | "upca" | "code39";

export type BarcodeRenderOptions = {
  /** Width of one narrow module in pixels. */
  moduleWidth?: number;
  /** Height of the bars in pixels. */
  height?: number;
  showText?: boolean;
};

export type BarcodeResult =
  | { ok: true; symbology: BarcodeSymbology; value: string; displayValue: string; svg: string }
  | { ok: false; error: string };

const L_CODES = [
  "0001101",
  "0011001",
  "0010011",
  "0111101",
  "0100011",
  "0110001",
  "0101111",
  "0111011",
  "0110111",
  "0001011",
];
const R_CODES = L_CODES.map((code) => code.replace(/[01]/g, (bit) => (bit === "0" ? "1" : "0")));
const G_CODES = R_CODES.map((code) => code.split("").reverse().join(""));
const PARITY = [
  "LLLLLL",
  "LLGLGG",
  "LLGGLG",
  "LLGGGL",
  "LGLLGG",
  "LGGLLG",
  "LGGGLL",
  "LGLGLG",
  "LGLGGL",
  "LGGLGL",
];

export function ean13CheckDigit(first12: string): number {
  let sum = 0;
  for (let index = 0; index < 12; index += 1) {
    const digit = Number(first12[index] ?? 0);
    sum += index % 2 === 0 ? digit : digit * 3;
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  return ean13CheckDigit(code.slice(0, 12)) === Number(code[12]);
}

export function upcCheckDigit(first11: string): number {
  let sum = 0;
  for (let index = 0; index < 11; index += 1) {
    const digit = Number(first11[index] ?? 0);
    sum += index % 2 === 0 ? digit * 3 : digit;
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidUpcA(code: string): boolean {
  if (!/^\d{12}$/.test(code)) return false;
  return upcCheckDigit(code.slice(0, 11)) === Number(code[11]);
}

/** Turns 12 or 13 digits into a full EAN-13 code. */
export function normalizeEan13(input: string): { ok: true; code: string } | { ok: false; error: string } {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12) return { ok: true, code: digits + ean13CheckDigit(digits) };
  if (digits.length === 13) {
    return isValidEan13(digits)
      ? { ok: true, code: digits }
      : { ok: false, error: "The EAN-13 check digit is wrong. Remove the last digit to recalculate it." };
  }
  return { ok: false, error: "Enter 12 digits (the check digit is added) or 13 digits for EAN-13." };
}

export function normalizeUpcA(input: string): { ok: true; code: string } | { ok: false; error: string } {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 11) return { ok: true, code: digits + upcCheckDigit(digits) };
  if (digits.length === 12) {
    return isValidUpcA(digits)
      ? { ok: true, code: digits }
      : { ok: false, error: "The UPC-A check digit is wrong. Remove the last digit to recalculate it." };
  }
  return { ok: false, error: "Enter 11 digits (the check digit is added) or 12 digits for UPC-A." };
}

/** 95 modules: start, 6 left digits, center, 6 right digits, end. */
export function ean13Modules(code: string): string {
  const first = Number(code[0]);
  const parity = PARITY[first] ?? PARITY[0];
  let modules = "101";
  for (let index = 0; index < 6; index += 1) {
    const digit = Number(code[index + 1]);
    modules += parity[index] === "L" ? L_CODES[digit] : G_CODES[digit];
  }
  modules += "01010";
  for (let index = 6; index < 12; index += 1) {
    modules += R_CODES[Number(code[index + 1])];
  }
  modules += "101";
  return modules;
}

const CODE39_PATTERNS: Record<string, string> = {
  "0": "000110100",
  "1": "100100001",
  "2": "001100001",
  "3": "101100000",
  "4": "000110001",
  "5": "100110000",
  "6": "001110000",
  "7": "000100101",
  "8": "100100100",
  "9": "001100100",
  A: "100001001",
  B: "001001001",
  C: "101001000",
  D: "000011001",
  E: "100011000",
  F: "001011000",
  G: "000001101",
  H: "100001100",
  I: "001001100",
  J: "000011100",
  K: "100000011",
  L: "001000011",
  M: "101000010",
  N: "000010011",
  O: "100010010",
  P: "001010010",
  Q: "000000111",
  R: "100000110",
  S: "001000110",
  T: "000010110",
  U: "110000001",
  V: "011000001",
  W: "111000000",
  X: "010010001",
  Y: "110010000",
  Z: "011010000",
  "-": "010000101",
  ".": "110000100",
  " ": "011000100",
  $: "010101000",
  "/": "010100010",
  "+": "010001010",
  "%": "000101010",
  "*": "010010100",
};

export const CODE39_CHARACTERS = Object.keys(CODE39_PATTERNS).filter((char) => char !== "*").join("");

/** Builds alternating bars and spaces as widths in narrow modules for Code 39. */
export function code39Modules(value: string): { ok: true; modules: string } | { ok: false; error: string } {
  const text = value.trim().toUpperCase();
  if (!text) return { ok: false, error: "Enter a value to encode." };
  if (text.length > 40) return { ok: false, error: "Code 39 supports up to 40 characters here." };
  const invalid = [...new Set(text.split("").filter((char) => !(char in CODE39_PATTERNS) || char === "*"))];
  if (invalid.length > 0) {
    return {
      ok: false,
      error: `Code 39 cannot encode: ${invalid.join(" ")}. Use A–Z, 0–9, space and - . $ / + %.`,
    };
  }
  const sequence = `*${text}*`;
  const parts: string[] = [];
  for (const char of sequence) {
    const pattern = CODE39_PATTERNS[char];
    /* Each character has 9 elements (5 bars, 4 spaces); wide elements are 3 modules. */
    for (let index = 0; index < 9; index += 1) {
      const wide = pattern[index] === "1";
      parts.push(String(wide ? 3 : 1));
    }
    parts.push("1");
  }
  return { ok: true, modules: parts.join("") };
}

type Bar = { x: number; width: number };

function barsFromModules(modules: string, moduleWidth: number, startX: number): Bar[] {
  const bars: Bar[] = [];
  let x = startX;
  for (const width of modules.split("")) {
    const count = Number(width) || 0;
    if (count <= 0) continue;
    bars.push({ x, width: count * moduleWidth });
    x += count * moduleWidth;
  }
  return bars;
}

function svgDocument(width: number, height: number, bars: Bar[], barTop: number, barHeight: number, text: string, textY: number, fontSize: number): string {
  const barRects = bars
    .map(
      (bar) =>
        `<rect x="${bar.x.toFixed(2)}" y="${barTop}" width="${bar.width.toFixed(2)}" height="${barHeight}" fill="#000"/>`
    )
    .join("");
  const label = text
    ? `<text x="${(width / 2).toFixed(2)}" y="${textY}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${fontSize}" letter-spacing="2" fill="#000">${text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")}</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width.toFixed(0)}" height="${height.toFixed(0)}" viewBox="0 0 ${width.toFixed(0)} ${height.toFixed(0)}" role="img" aria-label="Barcode ${text}"><rect width="100%" height="100%" fill="#fff"/><g shape-rendering="crispEdges">${barRects}</g>${label}</svg>`;
}

function renderLinear(code: string, modules: string, options: BarcodeRenderOptions): string {
  const moduleWidth = Math.min(6, Math.max(1, Number(options.moduleWidth) || 2));
  const barHeight = Math.min(240, Math.max(30, Number(options.height) || 90));
  const showText = options.showText !== false;
  const quietZone = 10 * moduleWidth;
  const moduleCount = [...modules].reduce((sum, item) => sum + (Number(item) || 0), 0);
  const width = quietZone * 2 + moduleCount * moduleWidth;
  const padding = 12;
  const textHeight = showText ? 28 : 0;
  const height = padding * 2 + barHeight + textHeight;
  const bars = barsFromModules(modules, moduleWidth, quietZone);
  return svgDocument(
    width,
    height,
    bars,
    padding,
    barHeight,
    showText ? code : "",
    padding + barHeight + 20,
    Math.max(11, Math.min(18, moduleWidth * 7))
  );
}

export function createBarcode(
  symbology: BarcodeSymbology,
  rawValue: string,
  options: BarcodeRenderOptions = {}
): BarcodeResult {
  if (symbology === "ean13") {
    const normalized = normalizeEan13(rawValue);
    if (!normalized.ok) return normalized;
    return {
      ok: true,
      symbology,
      value: normalized.code,
      displayValue: normalized.code,
      svg: renderLinear(normalized.code, ean13Modules(normalized.code), options),
    };
  }
  if (symbology === "upca") {
    const normalized = normalizeUpcA(rawValue);
    if (!normalized.ok) return normalized;
    /* UPC-A bars are EAN-13 bars with a leading 0, but the text stays 12 digits. */
    const modules = ean13Modules(`0${normalized.code}`);
    return {
      ok: true,
      symbology,
      value: normalized.code,
      displayValue: normalized.code,
      svg: renderLinear(normalized.code, modules, options),
    };
  }
  const encoded = code39Modules(rawValue);
  if (!encoded.ok) return encoded;
  const value = rawValue.trim().toUpperCase();
  return {
    ok: true,
    symbology,
    value,
    displayValue: value,
    svg: renderLinear(value, encoded.modules, options),
  };
}
