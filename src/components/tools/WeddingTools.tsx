"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/** The planner is part of this app now, so the tool page opens it directly. */
export function WeddingPlanner() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/planner");
  }, [router]);

  return (
    <div className="card flex items-center gap-3 p-6">
      <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
      <p className="text-sm text-slate-600">Opening the wedding planner…</p>
    </div>
  );
}
