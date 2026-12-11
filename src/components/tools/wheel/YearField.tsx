"use client";

import { useEffect, useState } from "react";

/**
 * A year input that lets you type all four digits. The value is committed only
 * when it is a full, valid year, so a half-typed year never jumps to 1900.
 */
export function YearField({
  value,
  onCommit,
  className = "field",
  label = "Year",
}: {
  value: number;
  onCommit: (year: number) => void;
  className?: string;
  label?: string;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  return (
    <input
      type="number"
      inputMode="numeric"
      min={1900}
      max={2100}
      step={1}
      aria-label={label}
      value={draft}
      onChange={(event) => {
        setDraft(event.target.value);
        const next = Number(event.target.value);
        if (Number.isInteger(next) && next >= 1900 && next <= 2100) onCommit(next);
      }}
      onBlur={() => setDraft(String(value))}
      className={className}
    />
  );
}
