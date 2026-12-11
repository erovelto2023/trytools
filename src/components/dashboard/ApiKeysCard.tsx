"use client";

import { useState } from "react";
import { Check, ExternalLink, KeyRound, Trash2 } from "lucide-react";
import { AI_PROVIDERS, PROVIDER_KINDS } from "@/lib/ai-providers";

type SavedKey = { provider: string; lastFour: string; updatedAt: string };

export default function ApiKeysCard({ initialKeys }: { initialKeys: SavedKey[] }) {
  const [saved, setSaved] = useState<Record<string, SavedKey>>(
    Object.fromEntries(initialKeys.map((key) => [key.provider, key]))
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function save(provider: string) {
    const key = (drafts[provider] ?? "").trim();
    if (!key || busy) return;

    setBusy(provider);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/account/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, key }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        key?: SavedKey;
        error?: string;
      };
      if (!response.ok || !data.key) throw new Error(data.error || "Could not save the key.");

      setSaved((previous) => ({ ...previous, [provider]: data.key as SavedKey }));
      setDrafts((previous) => ({ ...previous, [provider]: "" }));
      setNotice("Key saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the key.");
    } finally {
      setBusy("");
    }
  }

  async function remove(provider: string) {
    if (busy) return;
    setBusy(provider);
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/account/keys?provider=${encodeURIComponent(provider)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Could not remove the key.");

      setSaved((previous) => {
        const next = { ...previous };
        delete next[provider];
        return next;
      });
      setNotice("Key removed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove the key.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="card divide-y divide-slate-100 overflow-hidden">
      {PROVIDER_KINDS.map((kind) => {
        const providers = AI_PROVIDERS.filter((provider) => provider.kind === kind.id);
        if (providers.length === 0) return null;
        return (
          <div key={kind.id}>
            <p className="bg-slate-50 px-4 py-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              {kind.label}
            </p>
            {providers.map((provider) => {
              const current = saved[provider.id];
              return (
          <div key={provider.id} className="grid gap-3 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <KeyRound className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-900">{provider.name}</p>
                {current ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Saved · ends {current.lastFour}
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                    Not set
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="password"
                  value={drafts[provider.id] ?? ""}
                  onChange={(event) =>
                    setDrafts((previous) => ({ ...previous, [provider.id]: event.target.value }))
                  }
                  placeholder={current ? "Paste a new key to replace it" : provider.hint}
                  aria-label={`${provider.name} API key`}
                  autoComplete="off"
                  className="field h-9 max-w-xs text-sm"
                />
                <button
                  type="button"
                  onClick={() => void save(provider.id)}
                  disabled={busy === provider.id || !(drafts[provider.id] ?? "").trim()}
                  className="btn-secondary h-9 px-3 text-xs"
                >
                  {busy === provider.id ? "Saving…" : current ? "Replace" : "Save"}
                </button>
                {current && (
                  <button
                    type="button"
                    onClick={() => void remove(provider.id)}
                    disabled={busy === provider.id}
                    className="btn-secondary h-9 px-3 text-xs text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
            </div>
            <a
              href={provider.docs}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
            >
              Get a key
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
              </div>
              );
            })}
          </div>
        );
      })}

      <div className="p-4">
        {(error || notice) && (
          <p className={`mb-2 text-xs ${error ? "text-rose-600" : "text-emerald-700"}`}>
            {error || notice}
          </p>
        )}
        <p className="text-xs leading-5 text-slate-500">
          Keys are encrypted before they are stored and are never shown again. They are used only
          for AI features you start, and you can remove them at any time.
        </p>
      </div>
    </div>
  );
}
