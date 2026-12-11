/** Formatters shared by server pages and client grids. */

export function formatCount(value: number): string {
  return new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

/** Whole days since a date, with a floor of 1 so a rate is always defined. */
export function daysSince(iso: string): number {
  const time = new Date(iso).getTime();
  if (!Number.isFinite(time)) return 1;
  return Math.max(1, Math.round((Date.now() - time) / 86_400_000));
}

/** Average views for each day the video has been public. */
export function viewsPerDay(views: number, publishedAt: string): number {
  return Math.round(views / daysSince(publishedAt));
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" });
}
