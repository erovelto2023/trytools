"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2 } from "lucide-react";

export default function ToolFavorite({ slug }: { slug: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    fetch("/api/user/favorites")
      .then((response) => (response.ok ? response.json() : { favorites: [] }))
      .then((data) => {
        if (!active) return;
        setSaved(Array.isArray(data.favorites) && data.favorites.includes(slug));
        setReady(true);
      })
      .catch(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  async function toggle() {
    setLoading(true);
    try {
      const response = await fetch("/api/user/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });

      if (response.status === 401) {
        router.push(`/login?next=/tools/${slug}`);
        return;
      }

      const data = await response.json();
      if (response.ok) setSaved(Boolean(data.saved));
    } finally {
      setLoading(false);
    }
  }

  if (!ready) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={loading}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
        saved
          ? "border-rose-200 bg-rose-50 text-rose-600"
          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
      }`}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Heart className={`h-3.5 w-3.5 ${saved ? "fill-rose-500 text-rose-500" : ""}`} />
      )}
      {saved ? "Saved" : "Save tool"}
    </button>
  );
}
