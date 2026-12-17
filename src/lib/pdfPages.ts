/**
 * Page ranges for the Merge and Split PDF tool. The text shows page numbers
 * starting at 1; the lists hold page positions starting at 0.
 */

/**
 * Read text like "1-3, 5, 8-10" into sorted, unique 0-based page positions.
 * Returns null when the text is not a page list or names a page outside
 * 1 to pageCount. Empty text gives an empty list.
 */
export function parsePageRanges(text: string, pageCount: number): number[] | null {
  const clean = text.trim();
  if (!clean) return [];

  const pages = new Set<number>();
  for (const part of clean.split(",")) {
    const token = part.trim();
    if (!token) continue;
    const match = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(token);
    if (!match) return null;
    let from = Number(match[1]);
    let to = match[2] ? Number(match[2]) : from;
    if (from > to) [from, to] = [to, from];
    if (from < 1 || to > pageCount) return null;
    for (let page = from; page <= to; page += 1) pages.add(page - 1);
  }
  return [...pages].sort((a, b) => a - b);
}

/** Write 0-based page positions as text like "1-3, 5". */
export function formatPageRanges(pages: number[]): string {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = -1;
  let previous = -1;

  for (const page of sorted) {
    if (start === -1) {
      start = page;
      previous = page;
      continue;
    }
    if (page === previous + 1) {
      previous = page;
      continue;
    }
    parts.push(start === previous ? `${start + 1}` : `${start + 1}-${previous + 1}`);
    start = page;
    previous = page;
  }
  if (start !== -1) parts.push(start === previous ? `${start + 1}` : `${start + 1}-${previous + 1}`);
  return parts.join(", ");
}
