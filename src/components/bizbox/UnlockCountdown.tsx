"use client";

import { useEffect, useState } from "react";

function format(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "less than a minute";
  const minutes = Math.ceil(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days} d ${hours} h`;
  if (hours > 0) return `${hours} h ${mins} m`;
  return `${mins} m`;
}

/** Live time left until the next box unlocks. `ms` is the server value at render. */
export default function UnlockCountdown({ ms }: { ms: number }) {
  const [left, setLeft] = useState(ms);

  useEffect(() => {
    const target = Date.now() + ms;
    setLeft(Math.max(0, target - Date.now()));
    const timer = window.setInterval(() => {
      setLeft(Math.max(0, target - Date.now()));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [ms]);

  return <span title="New boxes unlock at midnight Eastern time">{format(left)}</span>;
}
