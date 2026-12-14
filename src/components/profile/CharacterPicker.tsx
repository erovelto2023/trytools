"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { CHARACTERS } from "@/lib/characters";

/** Lets a member pick the studio-cast character they play as. */
export default function CharacterPicker({ initial }: { initial: string }) {
  const [current, setCurrent] = useState(initial);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  async function pick(characterId: string) {
    if (busy) return;
    setBusy(characterId || "none");
    setNote("");
    try {
      const response = await fetch("/api/account/character", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ characterId }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setNote(data?.error ?? "Could not save your avatar.");
        return;
      }
      setCurrent(characterId);
      setNote(characterId ? "Avatar saved." : "Avatar cleared.");
    } catch {
      setNote("Could not save your avatar.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="card mt-6 p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Your game avatar</h2>
          <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">
            Pick the presenter you play as in the play rooms. The computer also takes one of these
            faces when you play it. Your choice shows beside your name at the table.
          </p>
        </div>
        {current && (
          <button
            type="button"
            onClick={() => void pick("")}
            disabled={Boolean(busy)}
            className="btn-secondary h-9 px-3 text-xs"
          >
            Clear
          </button>
        )}
      </div>

      <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {CHARACTERS.map((person) => {
          const chosen = person.id === current;
          return (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => void pick(person.id)}
                disabled={Boolean(busy)}
                aria-pressed={chosen}
                aria-label={`${person.name}, ${person.role}`}
                className={`group relative w-full overflow-hidden rounded-xl ring-1 transition ${
                  chosen
                    ? "ring-2 ring-brand-500"
                    : "ring-slate-200 hover:-translate-y-0.5 hover:ring-slate-300"
                }`}
              >
                <img
                  src={person.image}
                  alt=""
                  width={512}
                  height={512}
                  className="aspect-square w-full object-cover"
                  loading="lazy"
                />
                <span className="block truncate bg-slate-900/90 px-1 py-1 text-[10px] font-semibold text-white">
                  {person.name}
                </span>
                {chosen && (
                  <span className="absolute top-1 right-1 rounded-full bg-brand-500 p-0.5 text-white">
                    <Check className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
                {busy === person.id && (
                  <span className="absolute inset-0 grid place-items-center bg-slate-900/50">
                    <Loader2 className="h-4 w-4 animate-spin text-white" aria-hidden="true" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <p className="mt-2 min-h-4 text-[11px] text-slate-500" aria-live="polite">
        {note}
      </p>
    </section>
  );
}
