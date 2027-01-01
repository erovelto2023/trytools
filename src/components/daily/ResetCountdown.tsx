"use client";

import { useEffect, useState } from "react";
import { formatResetCountdown, msToNextEasternDay } from "@/lib/daily-date";

/** The time until the next midnight Eastern time, updated a few times a minute. */
export default function ResetCountdown({
  label = "New challenges in",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setMs(msToNextEasternDay());
    tick();
    const timer = window.setInterval(tick, 15_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span className={className} title="A new challenge opens in every game at midnight Eastern time.">
      {label} {ms === null ? "midnight Eastern time" : formatResetCountdown(ms)}
    </span>
  );
}
