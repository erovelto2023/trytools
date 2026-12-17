"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  Command,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Shield,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { ToolIcon } from "./ToolIcon";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";
import { plans } from "@/lib/plans";
import type { SessionUser } from "@/lib/auth";

type SearchHit = {
  slug: string;
  name: string;
  description: string;
  category: string;
  icon: string;
};

export default function Header({ user, toolCount }: { user: SessionUser | null; toolCount: number }) {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /* The catalog stays on the server, so the browser only gets the matches. */
  useEffect(() => {
    const text = query.trim();
    if (!text) {
      setResults([]);
      setTotal(0);
      setSuggestion(null);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/tools/search?q=${encodeURIComponent(text)}&limit=6`,
          { signal: controller.signal }
        );
        const data = await response.json();
        setResults(data.results ?? []);
        setTotal(data.total ?? 0);
        setSuggestion(data.suggestion ?? null);
      } catch {
        /* A failed search keeps the last results. */
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const isSearchShortcut =
        (event.key === "k" && (event.metaKey || event.ctrlKey)) ||
        (event.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA");

      if (isSearchShortcut) {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "Escape") {
        setSearchOpen(false);
        setMobileOpen(false);
        setAccountOpen(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      const timer = setTimeout(() => inputRef.current?.focus(), 40);
      return () => clearTimeout(timer);
    }
    setQuery("");
  }, [searchOpen]);

  function goToTool(slug: string) {
    setSearchOpen(false);
    router.push(`/tools/${slug}`);
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAccountOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 sm:px-6">
          <Logo />

          <nav className="ml-4 hidden items-center gap-1 md:flex">
            <Link href="/tools" className="btn-ghost">
              All tools
            </Link>
            <Link href="/#categories" className="btn-ghost">
              Categories
            </Link>
            <Link href="/blog" className="btn-ghost">
              Blog
            </Link>
            <Link href="/pricing" className="btn-ghost">
              Pricing
            </Link>
            <Link href="/advertise" className="btn-ghost">
              Advertise
            </Link>
            <a
              href="https://courses.gg/community/trytools-business-community"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost"
            >
              Community
            </a>
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900" />

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 py-2 pr-2 pl-3 text-sm text-slate-500 transition hover:border-slate-300 hover:bg-white sm:flex"
            >
              <Search className="h-4 w-4" />
              <span className="pr-6">Search tools…</span>
              <kbd className="flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search tools"
              className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 sm:hidden"
            >
              <Search className="h-5 w-5" />
            </button>

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountOpen((open) => !open)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 py-1.5 pr-2 pl-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  {user.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatar}
                      alt=""
                      className="h-7 w-7 rounded-lg object-cover ring-1 ring-slate-200"
                    />
                  ) : (
                    <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-100 text-xs font-semibold text-brand-700">
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden max-w-[110px] truncate sm:block">{user.name.split(" ")[0]}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {accountOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="Close menu"
                      className="fixed inset-0 z-10 cursor-default"
                      onClick={() => setAccountOpen(false)}
                    />
                    <div className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/5">
                      <div className="px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                          <span className="shrink-0 rounded-full bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-200 ring-inset">
                            {plans[user.plan].name}
                          </span>
                        </div>
                        <p className="truncate text-xs text-slate-500">{user.email}</p>
                      </div>
                      <div className="my-1 h-px bg-slate-100" />
                      <Link
                        href="/dashboard"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <LayoutDashboard className="h-4 w-4 text-slate-400" /> Dashboard
                      </Link>
                      <Link
                        href="/daily"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <CalendarDays className="h-4 w-4 text-slate-400" /> Daily challenge
                      </Link>
                      <Link
                        href="/profile"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <UserRound className="h-4 w-4 text-slate-400" /> Profile
                      </Link>
                      <Link
                        href="/pricing"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <Sparkles className="h-4 w-4 text-slate-400" /> Plans &amp; pricing
                      </Link>
                      {user.role === "admin" && (
                        <Link
                          href="/admin"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <Shield className="h-4 w-4 text-slate-400" /> Admin area
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={signOut}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <LogOut className="h-4 w-4 text-slate-400" /> Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="btn-ghost hidden sm:inline-flex">
                  Sign in
                </Link>
                <Link href="/register" className="btn-primary !px-3.5 !py-2 text-[13px]">
                  Get started
                </Link>
              </div>
            )}

            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileOpen((open) => !open)}
              className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-100 bg-white px-5 py-4 md:hidden">
            <div className="flex flex-col gap-1">
              <Link href="/tools" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                All tools
              </Link>
              <Link href="/#categories" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Categories
              </Link>
              <Link href="/blog" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Blog
              </Link>
              <Link href="/pricing" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Pricing
              </Link>
              <Link href="/advertise" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                Advertise
              </Link>
              <a
                href="https://courses.gg/community/trytools-business-community"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Community
              </a>
              {user ? (
                <>
                  <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    Dashboard
                  </Link>
                  <Link href="/daily" onClick={() => setMobileOpen(false)} className="inline-flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    <CalendarDays className="h-4 w-4 text-slate-400" /> Daily challenge
                  </Link>
                  <Link href="/profile" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    Profile
                  </Link>
                  {user.role === "admin" && (
                    <Link href="/admin" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                      Admin area
                    </Link>
                  )}
                </>
              ) : (
                <Link href="/login" onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Sign in
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {searchOpen && (
        <div className="fixed inset-0 z-50 flex justify-center px-4 pt-[10vh]">
          <button
            type="button"
            aria-label="Close search"
            className="absolute inset-0 cursor-default bg-slate-900/30 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
          />
          <div className="relative h-fit w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20">
            <div className="flex items-center gap-3 border-b border-slate-100 px-4">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && query.trim() && results[0]) goToTool(results[0].slug);
                }}
                placeholder="Search tools, e.g. json, image, password…"
                className="h-14 flex-1 bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
              />
              <kbd className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                ESC
              </kbd>
            </div>

            <div className="max-h-[52vh] overflow-y-auto p-2">
              {!query.trim() ? (
                <p className="px-3 py-8 text-center text-sm text-slate-500">
                  Type a tool name or keyword to search all {toolCount} tools.
                </p>
              ) : results.length === 0 ? (
                <div className="px-3 py-8 text-center text-sm text-slate-500">
                  <p>No tools match “{query}”. Try another keyword.</p>
                  {suggestion && (
                    <p className="mt-2">
                      Did you mean{" "}
                      <button
                        type="button"
                        onClick={() => setQuery(suggestion)}
                        className="font-medium text-brand-600 hover:underline"
                      >
                        {suggestion}
                      </button>
                      ?
                    </p>
                  )}
                </div>
              ) : (
                results.map((tool) => (
                  <button
                    key={tool.slug}
                    type="button"
                    onClick={() => goToTool(tool.slug)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                      <ToolIcon name={tool.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{tool.name}</span>
                      <span className="block truncate text-xs text-slate-500">{tool.description}</span>
                    </span>
                    <span className="hidden rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 sm:block">
                      {tool.category}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-[11px] text-slate-500">
              <span>
                {query.trim()
                  ? `${total} ${total === 1 ? "match" : "matches"}`
                  : `${toolCount} tools available`}
              </span>
              <Link href="/tools" onClick={() => setSearchOpen(false)} className="font-medium text-brand-600 hover:underline">
                Browse all tools →
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
