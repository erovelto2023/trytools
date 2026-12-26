"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5aa9ff] motion-reduce:transition-none";
export const inputClass =
  "w-full rounded-lg border border-[#223650] bg-[#081221] px-3 py-2 text-sm text-[#e6effc] placeholder:text-[#52709a] focus:border-[#5aa9ff] focus:outline-none";
export const labelClass = "mb-1.5 block text-[11px] font-semibold tracking-wider text-[#8fa7c7] uppercase";
export const panelClass = "rounded-2xl border border-[#1c3049] bg-[#0e1c31]";
export const primaryBtn = `inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#5aa9ff] px-3.5 py-2 text-sm font-semibold text-[#061326] transition hover:bg-[#7cbcff] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
export const secondaryBtn = `inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#223650] bg-[#112541] px-3 py-2 text-sm font-medium text-[#d5e3f7] transition hover:border-[#35557f] hover:bg-[#17304e] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
export const ghostBtn = `inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#9db4d2] transition hover:bg-[#13294a] hover:text-[#e6effc] disabled:cursor-not-allowed disabled:opacity-40 ${focusRing}`;
export const dangerBtn = `inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#5a3243] bg-[#2a1a26] px-3 py-1.5 text-xs font-semibold text-[#ffb9b0] transition hover:border-[#7a3d52] hover:bg-[#351f2c] ${focusRing}`;
export const chipClass =
  "inline-flex items-center gap-1 rounded-full border border-[#223650] bg-[#0a1526] px-2 py-0.5 text-[11px] font-medium text-[#9db4d2]";

/** Six dark gradients for project tiles. The same project always gets the same pair. */
const PROJECT_TINTS: [string, string][] = [
  ["#3b82f6", "#1e3a8a"],
  ["#8b5cf6", "#4c1d95"],
  ["#14b8a6", "#115e59"],
  ["#f59e0b", "#92400e"],
  ["#ec4899", "#831843"],
  ["#38bdf8", "#075985"],
];

/** Two-colour gradient for a project tile, picked from the project id. */
export function projectTint(id: string): [string, string] {
  let sum = 0;
  for (let index = 0; index < id.length; index += 1) sum = (sum + id.charCodeAt(index)) % 997;
  return PROJECT_TINTS[sum % PROJECT_TINTS.length];
}

export function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-[#1c3049] bg-[#0c1729] px-3 py-2.5">
      <p className="text-[10px] font-semibold tracking-wider text-[#6f88a8] uppercase">{label}</p>
      <p className="mt-0.5 text-lg font-semibold text-[#eaf2ff] tabular-nums">{value}</p>
    </div>
  );
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyButton({
  label,
  text,
  className = secondaryBtn,
  title,
}: {
  label: string;
  text: string;
  className?: string;
  title?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );

  async function handleCopy() {
    if (!text) return;
    const ok = await writeClipboard(text);
    setState(ok ? "copied" : "failed");
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!text}
      title={title}
      aria-label={title ?? label}
      className={className}
    >
      {state === "copied" ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label}
    </button>
  );
}

export function downloadBlob(filename: string, blob: Blob) {
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  } catch {
    /* A blocked download does not break the rest of the page. */
  }
}

export function downloadText(filename: string, text: string, type: string = "text/plain") {
  try {
    downloadBlob(filename, new Blob([text], { type: `${type};charset=utf-8` }));
  } catch {
    /* A blocked download does not break the rest of the page. */
  }
}

export function safeFileName(name: string, fallback: string = "clipwright"): string {
  const clean = String(name ?? "")
    .replace(/[^a-z0-9._-]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return clean || fallback;
}

/** A two-step button for actions that remove or replace work. */
export function ConfirmButton({
  label,
  confirmLabel,
  onConfirm,
  className = secondaryBtn,
  ariaLabel,
  immediate = false,
  icon,
  title,
  disabled = false,
}: {
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  className?: string;
  ariaLabel?: string;
  immediate?: boolean;
  /** Shows this instead of the label until the button is armed. */
  icon?: ReactNode;
  title?: string;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    []
  );
  useEffect(() => {
    if (disabled) setArmed(false);
  }, [disabled]);

  function handleClick() {
    if (disabled) return;
    if (immediate) {
      onConfirm();
      return;
    }
    if (armed) {
      if (timer.current !== null) window.clearTimeout(timer.current);
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setArmed(false), 4000);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      title={title ?? label}
      aria-label={ariaLabel ?? label}
      className={armed ? dangerBtn : className}
    >
      {armed ? confirmLabel : icon ?? label}
    </button>
  );
}
