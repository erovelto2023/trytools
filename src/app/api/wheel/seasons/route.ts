import { NextResponse } from "next/server";
import { Seasons } from "astronomy-engine";

export const dynamic = "force-dynamic";

/** The equinoxes and solstices for one year, as UTC instants. */
export async function GET(request: Request) {
  const raw = Number(new URL(request.url).searchParams.get("year"));
  const year = Number.isInteger(raw) && raw >= 1900 && raw <= 2100 ? raw : new Date().getFullYear();

  try {
    const events = Seasons(year);
    return NextResponse.json(
      {
        year,
        events: {
          springEquinox: events.mar_equinox.date.toISOString(),
          summerSolstice: events.jun_solstice.date.toISOString(),
          autumnEquinox: events.sep_equinox.date.toISOString(),
          winterSolstice: events.dec_solstice.date.toISOString(),
        },
      },
      { headers: { "cache-control": "public, max-age=86400" } }
    );
  } catch (error) {
    console.error("[wheel] seasons", error);
    return NextResponse.json({ error: "Season dates are not available." }, { status: 503 });
  }
}
