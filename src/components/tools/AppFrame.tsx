"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { ExternalLink, Loader2, RefreshCw, Terminal } from "lucide-react";
import type { ConnectedApp } from "@/lib/apps";

type Status = "checking" | "up" | "down";

/**
 * Embeds an app that runs as its own project, and explains how to start it when
 * it is not reachable. Nothing is bundled here — the frame points at the app's
 * own origin, so edits to that app appear without touching this site.
 */
export function AppFrame({ app, steps }: { app: ConnectedApp; steps: ReactNode }) {
  const [status, setStatus] = useState<Status>("checking");
  const url = `${app.origin}${app.framePath}`;
  /* A path such as /studio is served by this site, so it needs no domain name. */
  const address = app.origin.startsWith("/")
    ? "this site"
    : app.origin.replace(/^https?:\/\//, "");

  const check = useCallback(async () => {
    setStatus("checking");
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2500);
    try {
      // no-cors: we only need to know whether the app answers there.
      await fetch(`${app.origin}${app.healthPath}`, {
        mode: "no-cors",
        cache: "no-store",
        signal: controller.signal,
      });
      setStatus("up");
    } catch {
      setStatus("down");
    } finally {
      window.clearTimeout(timer);
    }
  }, [app.origin, app.healthPath]);

  useEffect(() => {
    void check();
  }, [check]);

  if (status === "up") {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5">
          <p className="flex items-center gap-2 text-[12px] text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Connected to {app.name} at {address}
          </p>
          <a
            href={app.origin}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-white/20"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open full screen
          </a>
        </div>
        <iframe
          src={url}
          title={`${app.name} app`}
          className="h-[min(85vh,900px)] min-h-[640px] w-full border-0 bg-white"
        />
      </div>
    );
  }

  return (
    <div className="card p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <h2 className="text-base font-semibold text-slate-900">
            {status === "checking" ? `Looking for ${app.name}…` : `Start ${app.name} to connect`}
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-slate-600">{app.summary}</p>
        </div>
        {status === "checking" ? (
          <span className="inline-flex items-center gap-2 text-[13px] text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking {address}
          </span>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void check()} className="btn-primary">
              <RefreshCw className="h-4 w-4" /> Retry connection
            </button>
            <a href={app.origin} target="_blank" rel="noreferrer" className="btn-secondary">
              <ExternalLink className="h-4 w-4" /> Open anyway
            </a>
          </div>
        )}
      </div>

      <ol className="mt-6 grid gap-3 text-[13.5px] leading-6 text-slate-700">{steps}</ol>

      <p className="mt-5 flex items-start gap-2 text-[12px] leading-5 text-slate-500">
        <Terminal className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Connection checks look only at the app's own address; nothing is sent to this site or anywhere
        else.
      </p>
    </div>
  );
}

export function AppStep({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="rounded-xl bg-slate-50 p-4">
      <span className="font-semibold text-slate-900">{title}</span> {children}
    </li>
  );
}

export function AppCode({ children }: { children: ReactNode }) {
  return (
    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[12px] text-slate-800 ring-1 ring-slate-200">
      {children}
    </code>
  );
}
