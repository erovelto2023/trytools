import Link from "next/link";
import { ArrowLeft, Download, Mail, Users } from "lucide-react";
import { listSubscribers, subscriberCounts } from "@/lib/subscribers";

export const dynamic = "force-dynamic";

export const metadata = { title: "Email list" };

export default async function AdminSubscribersPage() {
  const [rows, counts] = await Promise.all([listSubscribers(), subscriberCounts()]);
  const webhookReady = Boolean(process.env.BLOG_EMAIL_WEBHOOK_URL?.trim());

  return (
    <div>
      <Link
        href="/admin/blog"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Blog posts
      </Link>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Blog email list</h1>
          <p className="mt-1 text-sm text-slate-500">
            {counts.subscribed} {counts.subscribed === 1 ? "reader" : "readers"} on the list
            {counts.unsubscribed > 0 && ` · ${counts.unsubscribed} unsubscribed`}.
          </p>
        </div>
        <a href="/api/admin/subscribers/export" className="btn-secondary" download>
          <Download className="h-4 w-4" aria-hidden="true" /> Download CSV
        </a>
      </div>

      <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-[12px] leading-6 text-slate-600">
        {webhookReady
          ? "New sign-ups from the blog are saved here and also sent to your email tool."
          : "New sign-ups from the blog are saved here. To pass them to an email tool, set BLOG_EMAIL_WEBHOOK_URL on the server. It receives a JSON POST with the email, source and list name."}
      </div>

      {rows.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-16 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
            <Users className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-slate-900">No sign-ups yet</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            The sign-up box is on the blog index and under every post.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="hidden grid-cols-[1fr_120px_160px_110px] gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-[10px] font-semibold tracking-wider text-slate-500 uppercase sm:grid">
            <span>Email</span>
            <span>Status</span>
            <span>Source</span>
            <span>Joined</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => (
              <li
                key={row.id}
                className="grid grid-cols-1 gap-1.5 px-4 py-3 sm:grid-cols-[1fr_120px_160px_110px] sm:items-center sm:gap-3"
              >
                <span className="flex min-w-0 items-center gap-2 text-[13px] font-medium text-slate-900">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                  <span className="truncate">{row.email}</span>
                </span>
                <span>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      row.status === "subscribed"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {row.status === "subscribed" ? "Subscribed" : "Unsubscribed"}
                  </span>
                </span>
                <span className="truncate text-[11px] text-slate-500">{row.source}</span>
                <span className="text-[11px] text-slate-400">
                  {new Date(row.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
