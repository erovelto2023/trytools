"use client";

import { useId, useState, type ReactNode, type TextareaHTMLAttributes } from "react";
import { AlertCircle, Check, Copy, Download } from "lucide-react";

export function CopyButton({
  value,
  label = "Copy",
  variant = "secondary",
  onCopied,
}: {
  value: string;
  label?: string;
  variant?: "primary" | "secondary";
  onCopied?: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = document.createElement("textarea");
      area.value = value;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    setCopied(true);
    onCopied?.();
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!value}
      className={variant === "primary" ? "btn-primary" : "btn-secondary"}
    >
      {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
      {copied ? "Copied" : label}
    </button>
  );
}

export function DownloadLink({
  href,
  filename,
  label = "Download",
}: {
  href: string;
  filename: string;
  label?: string;
}) {
  return (
    <a href={href} download={filename} className="btn-primary">
      <Download className="h-4 w-4" /> {label}
    </a>
  );
}

export function TextArea({
  label,
  hint,
  mono = false,
  className = "",
  id,
  "aria-describedby": describedBy,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string; mono?: boolean }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const describedByValue = [describedBy, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      {label && (
        <label htmlFor={fieldId} className="label">
          {label}
        </label>
      )}
      <textarea
        {...props}
        id={fieldId}
        aria-describedby={describedByValue}
        className={`w-full resize-y rounded-xl border border-slate-200 bg-white p-3.5 text-sm leading-6 text-slate-800 shadow-xs outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100 ${
          mono ? "font-mono text-[13px]" : ""
        } ${className}`}
      />
      {hint && (
        <p id={hintId} className="mt-1.5 text-[11px] text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Input({
  label,
  hint,
  className = "",
  id,
  "aria-describedby": describedBy,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const describedByValue = [describedBy, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      {label && (
        <label htmlFor={fieldId} className="label">
          {label}
        </label>
      )}
      <input {...props} id={fieldId} aria-describedby={describedByValue} className={`field ${className}`} />
      {hint && (
        <p id={hintId} className="mt-1.5 text-[11px] text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Select({
  label,
  hint,
  options,
  className = "",
  id,
  "aria-describedby": describedBy,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
  hint?: string;
  options: { value: string; label: string }[];
}) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const describedByValue = [describedBy, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div>
      {label && (
        <label htmlFor={fieldId} className="label">
          {label}
        </label>
      )}
      <select
        {...props}
        id={fieldId}
        aria-describedby={describedByValue}
        className={`field appearance-none pr-8 ${className}`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={hintId} className="mt-1.5 text-[11px] text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-700 transition hover:border-slate-300">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition ${
          checked ? "bg-brand-600" : "bg-slate-200"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition ${
            checked ? "left-4.5" : "left-0.5"
          }`}
        />
      </button>
    </label>
  );
}

export function Segmented({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <div
      role={label ? "group" : undefined}
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
            value === option.value
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-3">
      <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{value}</p>
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12px] leading-5 text-rose-700">
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span className="break-words">{message}</span>
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-[11px] leading-5 text-slate-400">{children}</p>;
}

export function ToolPanel({ children }: { children: ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <div className="p-5 sm:p-6">{children}</div>
    </div>
  );
}

export function SplitLayout({ left, right }: { left: ReactNode; right: ReactNode }) {
  return <div className="grid gap-5 lg:grid-cols-2">{left}{right}</div>;
}
