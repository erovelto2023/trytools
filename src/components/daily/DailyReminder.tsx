"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { msToNextEasternDay } from "@/lib/daily-date";

const REMINDER_KEY = "tt-daily-reminder-v1";

/**
 * A one-click reminder for the next daily reset. It uses a browser notification
 * at midnight Eastern time while this site stays open in this browser.
 */
export default function DailyReminder({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const [ready, setReady] = useState(false);
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    const ok = typeof window !== "undefined" && "Notification" in window;
    setSupported(ok);
    try {
      setEnabled(ok && window.localStorage.getItem(REMINDER_KEY) === "1" && Notification.permission === "granted");
    } catch {
      /* Storage may be blocked. */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => {
      try {
        new Notification("New daily challenges are ready", {
          body: "All 10 challenges for the new Eastern day are open.",
          tag: "tt-daily-reset",
        });
      } catch {
        /* The browser may block the notification. */
      }
    }, msToNextEasternDay() + 1000);
    return () => window.clearTimeout(timer);
  }, [enabled]);

  async function turnOn() {
    if (!("Notification" in window)) {
      setNote("This browser cannot show reminders.");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        window.localStorage.setItem(REMINDER_KEY, "1");
        setEnabled(true);
        setNote("Reminder set for midnight Eastern time while this site stays open.");
      } else {
        setNote("Reminders are blocked. Allow notifications in your browser settings.");
      }
    } catch {
      setNote("Could not turn on reminders.");
    }
  }

  function turnOff() {
    try {
      window.localStorage.removeItem(REMINDER_KEY);
    } catch {
      /* Storage may be blocked. */
    }
    setEnabled(false);
    setNote("");
  }

  if (!ready || !supported) return null;

  const base =
    tone === "light"
      ? "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
      : "border-white/15 bg-white/5 text-slate-200 hover:border-white/35 hover:bg-white/10";

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={enabled ? turnOff : turnOn}
        aria-pressed={enabled}
        title="Shows a browser notification at midnight Eastern time while this site stays open in this browser."
        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition ${base}`}
      >
        {enabled ? (
          <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {enabled ? "Reminder on" : "Remind me at reset"}
      </button>
      {note && (
        <span className={`text-[11px] ${tone === "light" ? "text-slate-500" : "text-slate-400"}`}>
          {note}
        </span>
      )}
    </span>
  );
}
