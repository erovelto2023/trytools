"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, Loader2, Unlink } from "lucide-react";

type ManagerPost = { slug: string; title: string; connectedSlugs: string[] };

/** Connects and disconnects posts in the blog network. */
export default function NetworkManager({ posts }: { posts: ManagerPost[] }) {
  const router = useRouter();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const names = new Map(posts.map((post) => [post.slug, post.title]));

  async function send(action: "connect" | "disconnect", slug: string, targetSlug: string) {
    if (!slug || !targetSlug || slug === targetSlug) return;
    setBusy(`${action}:${slug}:${targetSlug}`);
    setError("");
    try {
      const response = await fetch("/api/admin/network", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, slug, targetSlug }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not save the connection.");
        return;
      }
      if (action === "disconnect") {
        setTo("");
      }
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy("");
    }
  }

  const alreadyConnected =
    Boolean(from && to && from !== to) &&
    (posts
      .find((post) => post.slug === from)
      ?.connectedSlugs.includes(to) ?? false);

  return (
    <div className="card p-5">
      <h2 className="text-base font-semibold tracking-tight text-slate-900">Connect two posts</h2>
      <p className="mt-1 text-[12px] leading-5 text-slate-500">
        A connection shows on both posts and adds links that search engines can follow.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="block">
          <span className="label">Post A</span>
          <select
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="field appearance-none pr-8"
          >
            <option value="">Pick a post…</option>
            {posts.map((post) => (
              <option key={post.slug} value={post.slug}>
                {post.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">Post B</span>
          <select
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="field appearance-none pr-8"
          >
            <option value="">Pick a post…</option>
            {posts.map((post) => (
              <option key={post.slug} value={post.slug} disabled={post.slug === from}>
                {post.title}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => send("connect", from, to)}
            disabled={!from || !to || from === to || Boolean(busy) || alreadyConnected}
            className="btn-primary"
          >
            {busy === `connect:${from}:${to}` ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Link2 className="h-4 w-4" aria-hidden="true" />
            )}
            Connect
          </button>
          <button
            type="button"
            onClick={() => send("disconnect", from, to)}
            disabled={!from || !to || from === to || Boolean(busy) || !alreadyConnected}
            className="btn-secondary"
          >
            {busy === `disconnect:${from}:${to}` ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Unlink className="h-4 w-4" aria-hidden="true" />
            )}
            Disconnect
          </button>
        </div>
      </div>
      {alreadyConnected && (
        <p className="mt-2 text-[11px] text-emerald-700">These two posts are already connected.</p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-[12px] text-rose-700">
          {error}
        </p>
      )}

      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Connected posts
        </p>
        {posts.every((post) => post.connectedSlugs.length === 0) ? (
          <p className="mt-2 text-[12px] text-slate-500">
            No connections yet. Pick two posts above and press Connect.
          </p>
        ) : (
          <ul className="mt-2 space-y-3">
            {posts
              .filter((post) => post.connectedSlugs.length > 0)
              .map((post) => (
                <li key={post.slug} className="rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-3">
                  <p className="text-[12.5px] font-semibold text-slate-800">{post.title}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {post.connectedSlugs.map((target) => (
                      <span
                        key={target}
                        className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200 ring-inset"
                      >
                        {names.get(target) ?? target}
                        <button
                          type="button"
                          onClick={() => send("disconnect", post.slug, target)}
                          disabled={Boolean(busy)}
                          aria-label={`Disconnect ${post.title} from ${names.get(target) ?? target}`}
                          title="Disconnect"
                          className="rounded-full p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Unlink className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                </li>
              ))}
          </ul>
        )}
      </div>
    </div>
  );
}
