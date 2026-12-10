import { Search, SearchX, TrendingUp } from "lucide-react";
import { getSearchStats } from "@/lib/search-log";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search insights" };

export default async function AdminInsightsPage() {
  const stats = await getSearchStats();

  const cards = [
    { label: "Searches", value: stats.total, note: "last 30 days", icon: Search },
    { label: "Different queries", value: stats.distinct, note: "last 30 days", icon: TrendingUp },
    { label: "No-result searches", value: stats.emptyCount, note: "tools to build", icon: SearchX },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Search insights</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
        What people type into the tool search. Searches with no result show the tools worth building
        next.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="card p-5">
            <div className="flex items-start justify-between">
              <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {card.label}
              </p>
              <card.icon className="h-4 w-4 text-slate-300" />
            </div>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              {card.value.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">{card.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-800">Top searches</h2>
          </div>

          {stats.top.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-slate-500">No searches recorded yet.</p>
              <p className="mt-1 text-[12px] text-slate-400">
                Searches appear here as soon as visitors use the tool search.
              </p>
            </div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  <th className="px-5 py-2.5">Query</th>
                  <th className="px-5 py-2.5 text-right">Searches</th>
                  <th className="px-5 py-2.5 text-right">Avg results</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.top.map((row) => (
                  <tr key={row.query}>
                    <td className="max-w-0 truncate px-5 py-2.5 text-[13px] text-slate-800">
                      {row.query}
                    </td>
                    <td className="px-5 py-2.5 text-right text-[13px] font-medium text-slate-700">
                      {row.count}
                    </td>
                    <td className="px-5 py-2.5 text-right text-[13px] text-slate-500">
                      {row.results}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-800">Searches with no result</h2>
          </div>

          {stats.empty.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-slate-500">No empty searches.</p>
              <p className="mt-1 text-[12px] text-slate-400">
                Every search so far found at least one tool.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.empty.map((row) => (
                <li key={row.query} className="flex items-center justify-between gap-3 px-5 py-2.5">
                  <span className="min-w-0 truncate text-[13px] text-slate-800">{row.query}</span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {row.count} {row.count === 1 ? "search" : "searches"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
