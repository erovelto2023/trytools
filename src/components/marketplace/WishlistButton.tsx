"use client";

import { useState } from "react";
import { Heart, Loader2 } from "lucide-react";
import { notifyWishlist, postJson } from "@/lib/marketplace/client";

export default function WishlistButton({
  productId,
  initialSaved = false,
  className = "",
  withLabel = false,
}: {
  productId: string;
  initialSaved?: boolean;
  className?: string;
  withLabel?: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await postJson<{ saved?: boolean; ids?: string[] }>("/api/marketplace/wishlist", { productId });
    setBusy(false);
    if (!res.ok) {
      setError(res.data.error || "Could not update your wishlist.");
      return;
    }
    setSaved(Boolean(res.data.saved));
    if (Array.isArray(res.data.ids)) notifyWishlist(res.data.ids);
  }

  return (
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void toggle();
      }}
      aria-pressed={saved}
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      title={error || (saved ? "Saved to wishlist" : "Save to wishlist")}
      className={
        withLabel
          ? `btn-secondary ${saved ? "!border-rose-300 !text-rose-500" : ""} ${className}`
          : `grid h-8 w-8 place-items-center rounded-full border border-slate-200/70 bg-white/85 text-slate-600 shadow-sm backdrop-blur transition hover:scale-105 hover:text-rose-500 ${saved ? "!text-rose-500" : ""} ${className}`
      }
    >
      {busy ? <Loader2 className={withLabel ? "h-4 w-4 animate-spin" : "h-3.5 w-3.5 animate-spin"} /> : <Heart className={`${withLabel ? "h-4 w-4" : "h-3.5 w-3.5"} ${saved ? "fill-rose-500 text-rose-500" : ""}`} />}
      {withLabel && <span>{saved ? "Saved to wishlist" : "Save to wishlist"}</span>}
    </button>
  );
}
