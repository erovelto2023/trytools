import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Heart, KeyRound, LayoutGrid, Sparkles } from "lucide-react";
import { getCurrentUserRecord } from "@/lib/auth";
import { getTool, popularTools, tools, type Tool } from "@/lib/tools";
import ToolCard from "@/components/ToolCard";
import ApiKeysCard from "@/components/dashboard/ApiKeysCard";
import RecentlyUsedTools from "@/components/RecentlyUsedTools";
import { plans } from "@/lib/plans";
import { accessFor, getToolAccessMap } from "@/lib/tool-access";
import { listUserKeys } from "@/lib/user-keys";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await getCurrentUserRecord();
  if (!user) redirect("/login?next=/dashboard");

  const accessMap = await getToolAccessMap();
  const keys = await listUserKeys(user.email);

  const favorites = user.favorites
    .map((slug) => getTool(slug))
    .filter((tool): tool is Tool => Boolean(tool));

  const suggestions = popularTools()
    .filter((tool) => !user.favorites.includes(tool.slug))
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Dashboard</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            Hey {user.name.split(" ")[0]} 👋
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Your workspace for the tools you use most.
          </p>
        </div>
        <Link href="/tools" className="btn-secondary">
          <LayoutGrid className="h-4 w-4" /> Browse all tools
        </Link>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Saved tools</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{favorites.length}</p>
        </div>
        <div className="card p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Tools available</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{tools.length}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-start justify-between">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Account</p>
            <Link href="/pricing" className="text-[11px] font-semibold text-brand-600 hover:underline">
              Manage
            </Link>
          </div>
          <p className="mt-1 truncate text-sm font-medium text-slate-800">{user.email}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {user.role === "admin" ? "Administrator" : "Member"} · {plans[user.plan].name} plan
          </p>
        </div>
      </div>

      <section className="mt-9">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-slate-400" />
          <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            AI keys
          </h2>
        </div>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Add your own keys for AI features. Keys are encrypted and stay on your account.
        </p>
        <div className="mt-3">
          <ApiKeysCard initialKeys={keys} />
        </div>
      </section>

      <div className="mt-9 space-y-9">
        <RecentlyUsedTools />

        <section>
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-rose-400" />
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              Your favourites
            </h2>
          </div>

          {favorites.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
              <p className="text-sm font-medium text-slate-800">Nothing saved yet.</p>
              <p className="mt-1 text-sm text-slate-500">
                Open any tool and press “Save tool” to pin it here.
              </p>
              <Link href="/tools" className="btn-primary mt-4">
                Find a tool <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {favorites.map((tool) => (
                <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-500" />
            <h2 className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
              Worth a try
            </h2>
          </div>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {suggestions.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} allowedPlans={accessFor(accessMap, tool.slug)} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
