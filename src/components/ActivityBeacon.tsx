"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { announceBadges } from "@/lib/badges-client";
import { utcDateKey } from "@/lib/word-guess/date";

/** Reads a tool address such as "/tools/word-counter" and returns its slug. */
function toolSlug(pathname: string): string {
  const match = /^\/tools\/([a-z0-9-]{1,60})\/?$/.exec(pathname || "");
  return match ? match[1] : "";
}

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    /* Private mode may block storage. The request still works. */
  }
}

/**
 * Tells the server that the player was here today, and which tool they opened.
 * It sends at most one request for the day and one for each tool, so the day
 * count and the tool list stay true without a request on every click.
 */
export default function ActivityBeacon({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!signedIn) return;

    const day = utcDateKey();
    const tool = toolSlug(pathname);
    const dayKey = `tt-touch-day-${day}`;
    const toolKey = tool ? `tt-touch-tool-${day}-${tool}` : "";

    const daySent = read(dayKey) === "1";
    const toolSent = toolKey ? read(toolKey) === "1" : true;

    /* The day mark also covers a visit to a tool, so one request is enough. */
    if (daySent && toolSent) return;

    const keys = daySent ? [toolKey] : [dayKey, ...(toolKey ? [toolKey] : [])];
    keys.forEach((key) => write(key, "1"));

    const body = JSON.stringify({ tool: tool || "", hour: new Date().getHours() });

    fetch("/api/activity/touch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { newBadges?: unknown } | null) => {
        if (data) announceBadges(data.newBadges);
      })
      .catch(() => {
        /* Try again on the next page view. */
        keys.forEach((key) => write(key, null));
      });
  }, [signedIn, pathname]);

  return null;
}
