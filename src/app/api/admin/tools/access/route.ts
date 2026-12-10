import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getToolAccessMap, normalizeAccessMap, saveToolAccessMap } from "@/lib/tool-access";
import { tools } from "@/lib/tools";

export const dynamic = "force-dynamic";

const KNOWN_TOOLS = new Set(tools.map((tool) => tool.slug));

/** Replace the whole override map. */
export async function PUT(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { access?: unknown };
    if (!body.access || typeof body.access !== "object") {
      return NextResponse.json({ error: "Send the access map to save." }, { status: 400 });
    }

    const map = normalizeAccessMap(body.access);
    await saveToolAccessMap(map);
    return NextResponse.json({ access: map });
  } catch (error) {
    console.error("[admin/tools/access PUT]", error);
    return NextResponse.json({ error: "Could not save tool permissions." }, { status: 500 });
  }
}

/** Update one tool, or reset it to its coded default. */
export async function PATCH(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      slug?: unknown;
      plans?: unknown;
      reset?: unknown;
    };
    const slug = String(body.slug ?? "");

    if (!KNOWN_TOOLS.has(slug)) {
      return NextResponse.json({ error: "Unknown tool." }, { status: 404 });
    }

    const map = await getToolAccessMap();

    if (body.reset === true) {
      delete map[slug];
    } else {
      if (!Array.isArray(body.plans)) {
        return NextResponse.json({ error: "Send the plans that can open this tool." }, { status: 400 });
      }

      const plans = normalizeAccessMap({ [slug]: body.plans })[slug] ?? [];
      if (body.plans.length > 0 && plans.length === 0) {
        return NextResponse.json({ error: "Choose at least one valid plan." }, { status: 400 });
      }

      // An empty list is deliberate: the tool is switched off for every plan.
      map[slug] = plans;
    }

    await saveToolAccessMap(map);
    return NextResponse.json({ slug, plans: map[slug] ?? null });
  } catch (error) {
    console.error("[admin/tools/access PATCH]", error);
    return NextResponse.json({ error: "Could not save tool permissions." }, { status: 500 });
  }
}
