export const MAX_WORD_LIST_ENTRIES = 5000;
export const MAX_UPLOAD_BYTES = 1_000_000;
export const MIN_LIST_WORD_LENGTH = 3;
export const MAX_LIST_WORD_LENGTH = 12;

export type InputFormat = "auto" | "txt" | "csv";

export type Candidate = {
  raw: string;
  line: number;
};

export type Rejection = {
  raw: string;
  line: number;
  reason: string;
};

export type ListValidation = {
  total: number;
  accepted: string[];
  duplicates: Candidate[];
  rejected: Rejection[];
  byLength: Record<number, number>;
  columnCount: number;
  headers: string[];
  delimiter: "," | ";" | "\t" | null;
  overLimit: boolean;
  tooLong: boolean;
};

export type ParseOptions = {
  text: string;
  format?: InputFormat;
  column?: number;
  hasHeader?: boolean;
  lengths?: number[] | null;
  removed?: string[];
};

/** Split CSV text into records. Quotes keep commas and line breaks inside a cell. */
export function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"' && cell === "") {
      quoted = true;
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }

  row.push(cell);
  rows.push(row);
  return rows;
}

function delimiterFor(text: string): "," | ";" | "\t" | null {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const options: ["," | ";" | "\t", number][] = [
    [",", (firstLine.match(/,/g) ?? []).length],
    [";", (firstLine.match(/;/g) ?? []).length],
    ["\t", (firstLine.match(/\t/g) ?? []).length],
  ];
  const best = options.sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : null;
}

function csvCandidates(
  text: string,
  column: number,
  hasHeader: boolean
): { candidates: Candidate[]; columnCount: number; headers: string[]; delimiter: "," | ";" | "\t" | null } {
  const delimiter = delimiterFor(text) ?? ",";
  const rows = parseDelimited(text, delimiter);
  const columnCount = rows.reduce((max, row) => Math.max(max, row.length), 1);
  const selected = Math.min(Math.max(column, 0), columnCount - 1);
  const headers = hasHeader ? (rows[0] ?? []).map((cell) => cell.trim()) : [];
  const start = hasHeader ? 1 : 0;
  const candidates: Candidate[] = [];

  for (let i = start; i < rows.length; i += 1) {
    const cell = (rows[i][selected] ?? "").trim();
    if (!cell) continue;
    candidates.push({ raw: cell, line: i + 1 });
  }
  return { candidates, columnCount, headers, delimiter };
}

function textCandidates(text: string, csv: boolean): Candidate[] {
  if (csv) {
    return csvCandidates(text, 0, false).candidates;
  }

  const candidates: Candidate[] = [];
  text.split(/\r?\n/).forEach((line, index) => {
    for (const part of line.split(/[,;\t]/)) {
      const raw = part.trim();
      if (raw) candidates.push({ raw, line: index + 1 });
    }
  });
  return candidates;
}

function rejectReason(raw: string, lengthFilter: number[] | null): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (value.length < MIN_LIST_WORD_LENGTH) return `Shorter than ${MIN_LIST_WORD_LENGTH} letters.`;
  if (value.length > MAX_LIST_WORD_LENGTH) return `Longer than ${MAX_LIST_WORD_LENGTH} letters.`;
  if (/[0-9]/.test(value)) return "Numbers are not allowed.";
  if (/\s/.test(value)) return "Spaces are not allowed. Use one word per entry.";
  if (!/^[A-Za-z]+$/.test(value)) {
    if (/[^\x00-\x7F]/.test(value)) return "Use A–Z letters only. Accents and symbols are not allowed.";
    return "Use A–Z letters only. Punctuation is not allowed.";
  }
  if (lengthFilter && lengthFilter.length > 0 && !lengthFilter.includes(value.length)) {
    return `Length ${value.length} is outside the selected lengths.`;
  }
  return null;
}

/** Validate every entry and report exactly what was kept, removed or rejected. */
export function validateList({
  text,
  format = "auto",
  column = 0,
  hasHeader = false,
  lengths = null,
  removed = [],
}: ParseOptions): ListValidation {
  const trimmed = text.trim();
  const tooLong = new TextEncoder().encode(trimmed).length > MAX_UPLOAD_BYTES;
  const wantsCsv = format === "csv" || (format === "auto" && delimiterFor(trimmed) !== null);
  const extracted = wantsCsv
    ? csvCandidates(trimmed, column, hasHeader)
    : { candidates: textCandidates(trimmed, false), columnCount: 1, headers: [], delimiter: null as null };
  const candidates = extracted.candidates;
  const overLimit = candidates.length > MAX_WORD_LIST_ENTRIES;
  const limited = candidates.slice(0, MAX_WORD_LIST_ENTRIES);
  const removedSet = new Set(removed.map((word) => word.toUpperCase()));
  const seen = new Set<string>();
  const acceptedAll: string[] = [];
  const accepted: string[] = [];
  const duplicates: Candidate[] = [];
  const rejected: Rejection[] = [];
  const byLength: Record<number, number> = {};

  for (const candidate of limited) {
    const reason = rejectReason(candidate.raw, lengths);
    if (reason) {
      rejected.push({ ...candidate, reason });
      continue;
    }
    const word = candidate.raw.toUpperCase();
    if (seen.has(word)) {
      duplicates.push(candidate);
      continue;
    }
    seen.add(word);
    acceptedAll.push(word);
    if (!removedSet.has(word)) {
      accepted.push(word);
      byLength[word.length] = (byLength[word.length] ?? 0) + 1;
    }
  }

  return {
    total: candidates.length,
    accepted,
    duplicates,
    rejected,
    byLength,
    columnCount: extracted.columnCount,
    headers: extracted.headers,
    delimiter: extracted.delimiter,
    overLimit,
    tooLong,
  };
}

export function lengthLabel(lengths: number[]): string {
  if (lengths.length === 0) return "No words";
  if (lengths.length === 1) return `${lengths[0]} letters`;
  return `${lengths[0]}–${lengths[lengths.length - 1]} letters`;
}

export function listLengths(words: string[]): number[] {
  return [...new Set(words.map((word) => word.length))].sort((a, b) => a - b);
}

export function slugifyFile(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "word-list";
}

export function downloadTextFile(name: string, text: string, type = "text/plain"): void {
  const blob = new Blob([text], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
