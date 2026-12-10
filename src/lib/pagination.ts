/** Page count for a list. Always at least one page, even when the list is empty. */
export function pageCountFor(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * Reads a page number from the URL. Bad values and out-of-range pages fall back
 * to a page that exists.
 */
export function pageFromParam(value: string | undefined, pageCount: number): number {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, pageCount);
}
