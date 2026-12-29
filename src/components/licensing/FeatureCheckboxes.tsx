"use client";

import { Check } from "lucide-react";
import type { LicenseFeatureDef } from "@/lib/licensing/rules";

/** Checkbox group for the extra features on one license, limited to the app feature catalog. */
export default function FeatureCheckboxes({
  features,
  selected,
  onChange,
  label = "Extra features",
  hint,
  emptyText = "This app has no features in its feature catalog yet.",
}: {
  features: LicenseFeatureDef[];
  selected: string[];
  onChange: (next: string[]) => void;
  label?: string;
  hint?: string;
  emptyText?: string;
}) {
  return (
    <div>
      <p className="text-[12px] font-medium text-slate-700">{label}</p>
      {hint && <p className="mt-0.5 text-[11.5px] leading-5 text-slate-500">{hint}</p>}
      {features.length === 0 ? (
        <p className="mt-1.5 text-[11.5px] leading-5 text-slate-500">{emptyText}</p>
      ) : (
        <div className="mt-1.5 flex flex-wrap gap-2">
          {features.map((feature) => {
            const checked = selected.includes(feature.key);
            return (
              <label
                key={feature.key}
                title={feature.description || undefined}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition focus-within:ring-2 focus-within:ring-brand-100 ${
                  checked
                    ? "border-brand-300 bg-brand-50 text-brand-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() =>
                    onChange(
                      checked
                        ? selected.filter((key) => key !== feature.key)
                        : [...selected, feature.key]
                    )
                  }
                />
                {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{feature.name || feature.key}</span>
                {feature.name && feature.name !== feature.key && (
                  <span className="font-mono text-[11px] opacity-70">{feature.key}</span>
                )}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
