import { NextResponse } from "next/server";
import { MoonPhase } from "astronomy-engine";
import type { PhaseId } from "@/lib/moon/ritual";

export const dynamic = "force-dynamic";

/* Phase angle in degrees: 0 is new, 90 first quarter, 180 full, 270 last quarter. */
export async function GET() {
  try {
    const now = new Date();
    const angle = MoonPhase(now);
    const phase: PhaseId =
      angle < 22.5 || angle >= 337.5
        ? "new"
        : angle < 157.5
          ? "waxing"
          : angle < 202.5
            ? "full"
            : "waning";

    return NextResponse.json(
      { phase, angle: Math.round(angle * 10) / 10, date: now.toISOString(), source: "astronomy-engine" },
      { headers: { "cache-control": "no-store" } }
    );
  } catch (error) {
    console.error("[moon] phase", error);
    return NextResponse.json({ error: "Phase data is not available." }, { status: 503 });
  }
}
