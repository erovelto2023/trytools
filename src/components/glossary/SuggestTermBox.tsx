"use client";

import { useState } from "react";
import { Lightbulb, Send } from "lucide-react";

/* Public box: a reader asks for a term that is not in the glossary yet.
   The request goes to the admin list of missing searches. */
export default function SuggestTermBox() {
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  const submit = async () => {
    const query = term.trim();
    if (query.length < 2 || query.length > 80) {
      setFailed(true);
      setMessage("Write the term in 2 to 80 letters.");
      return;
    }
    setBusy(true);
    setFailed(false);
    setMessage("");
    try {
      const res = await fetch("/api/glossary/gap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      if (!res.ok) throw new Error("failed");
      setTerm("");
      setMessage(`Thanks. We saved "${query}" and will look at it.`);
    } catch {
      setFailed(true);
      setMessage("Could not send the term. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="suggest-a-term" className="card p-6">
      <h2 id="suggest-a-term" className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
        <Lightbulb className="h-5 w-5 text-amber-500" aria-hidden="true" /> Suggest a term
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
        Cannot find a word you want to learn? Send it here. We add the most asked terms first.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="suggest-term-input">
          Term to suggest
        </label>
        <input
          id="suggest-term-input"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") void submit();
          }}
          maxLength={80}
          placeholder="For example: upsell, ROAS or landing page"
          className="field sm:max-w-md"
        />
        <button type="button" onClick={() => void submit()} disabled={busy} className="btn-primary sm:w-auto">
          <Send className="h-4 w-4" aria-hidden="true" /> {busy ? "Sending..." : "Send suggestion"}
        </button>
      </div>
      {message && (
        <p className={`mt-3 text-sm ${failed ? "text-rose-600" : "text-emerald-700"}`} role="status">
          {message}
        </p>
      )}
    </section>
  );
}
