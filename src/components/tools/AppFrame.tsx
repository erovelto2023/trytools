"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ExternalLink, Info } from "lucide-react";
import type { ConnectedApp } from "@/lib/apps";

/** Adds the app token before the hash, so the app's own routing still works. */
function withToken(url: string, token: string): string {
  if (!token) return url;
  const [base, hash] = url.split("#");
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}tt=${encodeURIComponent(token)}${hash ? `#${hash}` : ""}`;
}

/**
 * Opens an app that runs inside this site in its own browser tab.
 *
 * The page asks the browser for a new tab once, and always shows a button,
 * because a browser can block a tab that opens without a click. Steps for
 * editing or deploying the app sit under the button.
 */
export function AppFrame({
  app,
  steps,
  tokenPath,
}: {
  app: ConnectedApp;
  steps: ReactNode;
  /** When set, the frame gets a short-lived token for this app. */
  tokenPath?: string;
}) {
  const [token, setToken] = useState("");
  const [tokenLoaded, setTokenLoaded] = useState(!tokenPath);
  const opened = useRef(false);
  const url = withToken(`${app.origin}${app.framePath}`, token);

  useEffect(() => {
    if (!tokenPath) return;
    let active = true;
    fetch(tokenPath, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.token) setToken(String(data.token));
      })
      .catch(() => {
        // The app still opens; only the saved key is unavailable.
      })
      .finally(() => {
        if (active) setTokenLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [tokenPath]);

  /* Wait for the token, then ask for one new tab. The button covers a block. */
  useEffect(() => {
    if (!tokenLoaded || opened.current) return;
    opened.current = true;
    window.open(url, "_blank");
  }, [tokenLoaded, url]);

  return (
    <div className="card p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="text-[11px] font-semibold tracking-wider text-brand-600 uppercase">
            Opens in its own tab
          </p>
          <h2 className="mt-2 text-base font-semibold text-slate-900">
            {app.name} runs in a full browser tab
          </h2>
          <p className="mt-2 text-[14px] leading-6 text-slate-600">{app.summary}</p>
        </div>
        <a href={url} target="_blank" rel="noreferrer" className="btn-primary">
          <ExternalLink className="h-4 w-4" /> Open {app.name}
        </a>
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[12.5px] leading-5 text-slate-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        This page asked the browser to open {app.name} in a new tab. A browser can block a tab that
        opens without a click. If no tab opened, use the button above.
      </p>

      <ol className="mt-5 grid gap-3 text-[13.5px] leading-6 text-slate-700">{steps}</ol>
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
