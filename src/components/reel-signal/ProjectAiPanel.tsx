"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles } from "lucide-react";
import BriefExport from "./BriefExport";

type Provider = { id: string; name: string; lastFour: string };

export default function ProjectAiPanel({
  projectId,
  providers,
  initialResult,
  initialProvider,
  initialAt,
}: {
  projectId: string;
  providers: Provider[];
  initialResult: string;
  initialProvider: string;
  initialAt: string | null;
}) {
  const [provider, setProvider] = useState(
    providers.some((entry) => entry.id === initialProvider) ? initialProvider : providers[0]?.id || ""
  );
  const [result, setResult] = useState(initialResult);
  const [at, setAt] = useState(initialAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    if (busy || !provider) return;
    setBusy(true);
    setError("");

    try {
      const response = await fetch(`/api/reel-signal/projects/${projectId}/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        text?: string;
        at?: string;
        error?: string;
      };
      if (!response.ok || !data.text) {
        throw new Error(data.error || "The AI call failed.");
      }
      setResult(data.text);
      setAt(data.at ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The AI call failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
        <Sparkles className="h-4 w-4 text-brand-600" aria-hidden="true" />
        AI brief
      </h2>
      <p className="mt-1 text-xs leading-5 text-slate-500">
        The list, goal and notes go to your chosen provider. Your key stays on the server.
      </p>

      {providers.length === 0 ? (
        <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
          Add an OpenAI, OpenRouter, Anthropic or Google key on your{" "}
          <Link href="/dashboard" className="font-semibold underline">
            dashboard
          </Link>
          .
        </div>
      ) : (
        <>
          <label htmlFor="ai-provider" className="mt-4 block text-[11px] font-semibold text-slate-500 uppercase">
            Provider
          </label>
          <select
            id="ai-provider"
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
            className="field mt-1.5 h-9 text-sm"
          >
            {providers.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name} (…{entry.lastFour})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void run()}
            disabled={busy || !provider}
            className="btn-primary mt-3 w-full"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            {busy ? "Running…" : result ? "Run again" : "Run AI"}
          </button>
          {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}
        </>
      )}

      {result && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-500">
              {at ? `Saved ${new Date(at).toISOString().slice(0, 10)}` : "Saved result"}
            </p>
            <BriefExport markdown={result} name="reel-signal-project.md" />
          </div>
          <pre className="mt-2 max-h-[520px] overflow-auto rounded-xl bg-slate-50 p-4 text-[12.5px] leading-6 whitespace-pre-wrap text-slate-800">
            {result}
          </pre>
        </div>
      )}
    </div>
  );
}
