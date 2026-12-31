/**
 * HTTP byte-range parsing for private box files.
 * Video players (Safari and iPhone in particular) ask for byte ranges to play
 * and to seek. `end` is inclusive, as in the HTTP Content-Range header.
 */
export type ByteRangeResult =
  /** No usable Range header: send the whole file with 200. */
  | { kind: "none" }
  /** A valid range that starts past the end of the file: answer 416. */
  | { kind: "invalid" }
  /** One range inside the file: answer 206 with this inclusive range. */
  | { kind: "range"; start: number; end: number };

export function parseByteRange(header: string | null | undefined, size: number): ByteRangeResult {
  if (typeof header !== "string" || !header.trim()) return { kind: "none" };
  if (!Number.isFinite(size) || size <= 0) return { kind: "none" };
  const fileSize = Math.floor(size);

  const unit = /^bytes=(.+)$/i.exec(header.trim());
  if (!unit) return { kind: "none" };

  // One range only. Multiple ranges get the full file, which HTTP allows.
  const specs = unit[1].split(",").map((part) => part.trim());
  if (specs.length !== 1) return { kind: "none" };

  const match = /^(\d*)-(\d*)$/.exec(specs[0]);
  if (!match) return { kind: "none" };
  const startText = match[1];
  const endText = match[2];
  if (startText === "" && endText === "") return { kind: "none" };

  if (startText === "") {
    // Suffix range: the last N bytes.
    const suffix = Number(endText);
    if (!Number.isSafeInteger(suffix)) return { kind: "none" };
    if (suffix <= 0) return { kind: "invalid" };
    return { kind: "range", start: Math.max(0, fileSize - suffix), end: fileSize - 1 };
  }

  const start = Number(startText);
  if (!Number.isSafeInteger(start)) return { kind: "none" };
  if (start >= fileSize) return { kind: "invalid" };

  let end: number;
  if (endText === "") {
    end = fileSize - 1;
  } else {
    end = Number(endText);
    if (!Number.isSafeInteger(end)) return { kind: "none" };
    // "bytes=200-100" is a bad range: ignore the header and send the full file.
    if (end < start) return { kind: "none" };
    if (end >= fileSize) end = fileSize - 1;
  }

  return { kind: "range", start, end };
}
