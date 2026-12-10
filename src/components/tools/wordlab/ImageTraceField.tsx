"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { Hint, Select } from "../ui";
import { decodeTrace, encodeTrace, traceImage } from "@/lib/wordlab/trace";

/** Upload control that turns a picture into one outline, all in the browser. */
export default function ImageTraceField({
  label,
  hint,
  value,
  onTrace,
  onClear,
}: {
  label: string;
  hint?: string;
  value: string;
  onTrace: (trace: string) => void;
  onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const lastFile = useRef<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sensitivity, setSensitivity] = useState("1.7");
  const trace = decodeTrace(value);

  async function handleFile(file: File | undefined) {
    if (!file) return;
    lastFile.current = file;
    setBusy(true);
    setError("");
    try {
      const result = await traceImage(file, { sensitivity: Number(sensitivity) });
      onTrace(encodeTrace(result));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "That picture could not be traced.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const points = trace
    ? (() => {
        const xs = trace.points.map(([x]) => x);
        const ys = trace.points.map(([, y]) => y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        const width = Math.max(...xs) - minX || 1;
        const height = Math.max(...ys) - minY || 1;
        return trace.points.map(([x, y]) => `${((x - minX) / width) * 100},${((y - minY) / height) * 100}`).join(" ");
      })()
    : "";

  return (
    <div>
      <label className="label">{label}</label>

      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => void handleFile(event.target.files?.[0])}
      />

      {trace ? (
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 100 100" className="h-20 w-20 shrink-0 rounded-lg bg-slate-50" aria-hidden="true">
              <polygon points={points} fill="none" stroke="#4f46e5" strokeWidth={2} strokeLinejoin="round" />
            </svg>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium text-slate-900">Outline ready</p>
              <p className="mt-0.5 text-[11.5px] text-slate-500">
                One outline with {trace.points.length} corners. Change the dot count to suit the shape.
              </p>
            </div>
            <button type="button" onClick={onClear} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Remove the picture">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className="btn-secondary">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
              Use another picture
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="flex w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-6 text-center transition hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin text-brand-500" /> : <ImagePlus className="h-5 w-5 text-slate-400" />}
          <span className="text-[13px] font-medium text-slate-700">{busy ? "Finding the outline…" : "Choose a picture"}</span>
          <span className="text-[11px] text-slate-500">JPG, PNG or WebP. The file stays on your device.</span>
        </button>
      )}

      <div className="mt-3">
        <Select
          label="Shape detection"
          value={sensitivity}
          onChange={(event) => {
            const next = event.target.value;
            setSensitivity(next);
            if (lastFile.current) {
              setBusy(true);
              setError("");
              void traceImage(lastFile.current, { sensitivity: Number(next) })
                .then((result) => onTrace(encodeTrace(result)))
                .catch((failure) => setError(failure instanceof Error ? failure.message : "That picture could not be traced."))
                .finally(() => setBusy(false));
            }
          }}
          options={[
            { value: "1.7", label: "Standard (trims a soft shadow)" },
            { value: "1", label: "Keep more detail" },
          ]}
        />
      </div>

      {error ? <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[12px] text-amber-700">{error}</p> : null}
      {hint ? <div className="mt-1"><Hint>{hint}</Hint></div> : null}
    </div>
  );
}
