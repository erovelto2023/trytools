"use client";

import { useEffect, useState } from "react";
import { formatResetCountdown, msToNextUtcDay } from "@/lib/daily-date";

/** The time until the next 00:00 UTC, updated a few times a minute. */
export default function ResetCountdown({
  label = "New challenges in",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setMs(msToNextUtcDay());
    tick();
    const timer = window.setInterval(tick, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span className={className} title="A new challenge opens in every game at 00:00 UTC.">
      {label} {ms === null ? "00:00 UTC" : formatResetCountdown(ms)}
    </span>
  );
}
