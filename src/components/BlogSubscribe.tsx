"use client";

import { useId, useState } from "react";
import { Check, Loader2, Mail } from "lucide-react";

/** Email sign-up for new blog posts. Saves the address to the site database. */
export default function BlogSubscribe({ source = "blog" }: { source?: string }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setMessage("");
    try {
      const response = await fetch("/api/blog/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source, website }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        setState("error");
        setMessage(data.error ?? "Could not add your email. Try again.");
        return;
      }
      setState("done");
      setMessage(data.message ?? "You are on the list.");
      setEmail("");
    } catch {
      setState("error");
      setMessage("Network error. Check your connection and try again.");
    }
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="rounded-2xl border border-brand-100 bg-brand-50/60 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-md">
          <h2
            id={`${id}-title`}
            className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-slate-900"
          >
            <Mail className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Get new posts by email
          </h2>
          <p className="mt-1 text-[13px] leading-6 text-slate-600">
            A short email when a new guide or tool goes live. No spam. Unsubscribe any time.
          </p>
        </div>

        {state === "done" ? (
          <p
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-[13px] font-medium text-emerald-800"
          >
            <Check className="h-4 w-4" aria-hidden="true" /> {message}
          </p>
        ) : (
          <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-2 sm:w-auto">
            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor={`${id}-email`} className="sr-only">
                Email address
              </label>
              <input
                id={`${id}-email`}
                type="email"
                name="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                aria-describedby={state === "error" ? `${id}-error` : undefined}
                className="field sm:w-64"
              />
              <input
                type="text"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
                className="hidden"
              />
              <button type="submit" disabled={state === "sending"} className="btn-primary shrink-0">
                {state === "sending" ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Mail className="h-4 w-4" aria-hidden="true" />
                )}
                {state === "sending" ? "Adding…" : "Notify me"}
              </button>
            </div>
            {state === "error" && (
              <p id={`${id}-error`} role="alert" className="text-[12px] text-rose-700">
                {message}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
