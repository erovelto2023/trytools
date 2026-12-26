import { Star } from "lucide-react";

/** Star rating row. Server and client safe. */
export default function Stars({ rating, count, size = "sm" }: { rating: number; count?: number; size?: "sm" | "md" }) {
  const rounded = Math.round(Math.max(0, Math.min(5, Number(rating) || 0)) * 2) / 2;
  const px = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Rated ${rounded} out of 5`}>
      <span className="inline-flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star
            key={n}
            className={`${px} ${n <= rounded ? "fill-amber-400 text-amber-400" : n - 0.5 === rounded ? "fill-amber-400/50 text-amber-400" : "text-slate-300"}`}
          />
        ))}
      </span>
      {count !== undefined && (
        <span className="text-[11px] text-slate-500">
          {rounded > 0 ? `${rounded.toFixed(1)}` : "New"}
          {count > 0 ? ` (${count})` : ""}
        </span>
      )}
    </span>
  );
}
