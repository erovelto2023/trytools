"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { categories } from "@/lib/tools";

const CATEGORY_CHOICES = [...categories.map((category) => category.name), "Not sure"];

type Status = "idle" | "sending" | "sent" | "error";

export default function RequestToolForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [detailsLength, setDetailsLength] = useState(0);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);

    setStatus("sending");
    setError("");

    try {
      const response = await fetch("/api/tool-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolName: String(data.get("toolName") ?? ""),
          category: String(data.get("category") ?? ""),
          details: String(data.get("details") ?? ""),
          email: String(data.get("email") ?? ""),
          website: String(data.get("website") ?? ""),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as { error?: string };

      if (!response.ok) {
        setStatus("error");
        setError(payload.error || "We could not send your request. Please try again.");
        return;
      }

      form.reset();
      setDetailsLength(0);
      setStatus("sent");
    } catch {
      setStatus("error");
      setError("Network error — check your connection and try again.");
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
        <h2 className="mt-4 text-lg font-semibold text-slate-900">Request received</h2>
        <p className="mx-auto mt-2 max-w-sm text-[14px] leading-6 text-slate-600">
          Thanks — your idea is in the review queue. If you left an email address I&apos;ll reply when
          the tool goes live.
        </p>
        <button type="button" onClick={() => setStatus("idle")} className="btn-secondary mt-6">
          Request another tool
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="grid gap-5">
        <div>
          <label htmlFor="toolName" className="label">
            Tool name
          </label>
          <input
            id="toolName"
            name="toolName"
            required
            minLength={3}
            maxLength={120}
            placeholder="e.g. Invoice generator"
            className="field"
            autoComplete="off"
          />
        </div>

        <div>
          <label htmlFor="category" className="label">
            Which category fits best?
          </label>
          <select id="category" name="category" defaultValue="Not sure" className="field">
            {CATEGORY_CHOICES.map((choice) => (
              <option key={choice} value={choice}>
                {choice}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="details" className="label">
            What should it do?
          </label>
          <textarea
            id="details"
            name="details"
            required
            minLength={10}
            maxLength={2000}
            rows={6}
            onChange={(event) => setDetailsLength(event.target.value.length)}
            placeholder="Describe the inputs, the output and how you would use it. A link to a similar tool also helps."
            className="field resize-y"
          />
          <p className="mt-1.5 text-right text-[11px] text-slate-400">{detailsLength} / 2000</p>
        </div>

        <div>
          <label htmlFor="email" className="label">
            Your email <span className="text-slate-400 normal-case">(optional)</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            placeholder="you@example.com"
            className="field"
            autoComplete="email"
          />
          <p className="mt-1.5 text-[11px] text-slate-400">
            Only used to tell you when the tool is built. Never shown publicly.
          </p>
        </div>

        <div className="hidden" aria-hidden="true">
          <label htmlFor="website">Website</label>
          <input id="website" name="website" tabIndex={-1} autoComplete="off" />
        </div>

        {status === "error" && error ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={status === "sending"} className="btn-primary">
            {status === "sending" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Sending…
              </>
            ) : (
              <>
                <Send className="h-4 w-4" /> Send request
              </>
            )}
          </button>
          <p className="text-[11px] text-slate-400">One form, straight to the review queue. No account needed.</p>
        </div>
      </div>
    </form>
  );
}
