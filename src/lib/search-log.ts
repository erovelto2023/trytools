import { dbConnect } from "./mongodb";
import { SearchLog } from "./models";

const MAX_QUERY_LENGTH = 120;
const WINDOW_DAYS = 30;

/** Records one tool search. Never throws: analytics must not break a page. */
export async function logSearch(query: string, results: number): Promise<void> {
  const text = query.trim().toLowerCase().slice(0, MAX_QUERY_LENGTH);
  if (!text) return;

  try {
    await dbConnect();
    await SearchLog.create({
      query: text,
      results: Number.isFinite(results) ? Math.max(0, Math.round(results)) : 0,
    });
  } catch (error) {
    console.error("[search-log]", error);
  }
}

export type SearchStats = {
  /** Searches in the window. */
  total: number;
  /** Different search texts in the window. */
  distinct: number;
  /** Searches that returned no tool. */
  emptyCount: number;
  top: { query: string; count: number; results: number }[];
  empty: { query: string; count: number }[];
};

const EMPTY_STATS: SearchStats = { total: 0, distinct: 0, emptyCount: 0, top: [], empty: [] };

/** Search totals for the last 30 days. Returns empty data if the database is down. */
export async function getSearchStats(): Promise<SearchStats> {
  try {
    await dbConnect();
    const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const inWindow = { createdAt: { $gte: since } };

    const [summary, top, empty] = await Promise.all([
      SearchLog.aggregate<{ total: number; queries: string[] }>([
        { $match: inWindow },
        { $group: { _id: null, total: { $sum: 1 }, queries: { $addToSet: "$query" } } },
      ]),
      SearchLog.aggregate<{ _id: string; count: number; avgResults: number }>([
        { $match: inWindow },
        { $group: { _id: "$query", count: { $sum: 1 }, avgResults: { $avg: "$results" } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 20 },
      ]),
      SearchLog.aggregate<{ _id: string; count: number }>([
        { $match: { ...inWindow, results: 0 } },
        { $group: { _id: "$query", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 20 },
      ]),
    ]);

    return {
      total: summary[0]?.total ?? 0,
      distinct: summary[0]?.queries.length ?? 0,
      emptyCount: empty.reduce((sum, row) => sum + row.count, 0),
      top: top.map((row) => ({
        query: row._id,
        count: row.count,
        results: Math.round(row.avgResults ?? 0),
      })),
      empty: empty.map((row) => ({ query: row._id, count: row.count })),
    };
  } catch (error) {
    console.error("[search-log stats]", error);
    return EMPTY_STATS;
  }
}
