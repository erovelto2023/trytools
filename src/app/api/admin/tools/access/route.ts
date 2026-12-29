import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  getToolAccessMap,
  getToolExportMap,
  normalizeAccessMap,
  saveToolAccessMap,
  saveToolExportMap,
} from "@/lib/tool-access";
import { DEFAULT_EXPORT_RULE, normalizeExportMap } from "@/lib/tool-exports";
import { allTools } from "@/lib/tools";

export const dynamic = "force-dynamic";

const KNOWN_TOOLS = new Set(allTools.map((tool) => tool.slug));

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
      exports?: unknown;
      reset?: unknown;
    };
    const slug = String(body.slug ?? "");

    if (!KNOWN_TOOLS.has(slug)) {
      return NextResponse.json({ error: "Unknown tool." }, { status: 404 });
    }

    // Reset both rules for this tool: who can open it, and who can save.
    if (body.reset === true) {
      const access = await getToolAccessMap();
      delete access[slug];
      await saveToolAccessMap(access);

      const exports = await getToolExportMap();
      delete exports[slug];
      await saveToolExportMap(exports);

      return NextResponse.json({ slug, plans: null, exports: null });
    }

    // Who can save the output (PDF, image, print).
    if (body.exports !== undefined) {
      if (!body.exports || typeof body.exports !== "object") {
        return NextResponse.json({ error: "Send the saving rule to save." }, { status: 400 });
      }

      const exports = await getToolExportMap();
      exports[slug] = normalizeExportMap({ [slug]: body.exports })[slug] ?? DEFAULT_EXPORT_RULE;
      await saveToolExportMap(exports);
      return NextResponse.json({ slug, exports: exports[slug] });
    }

    if (!Array.isArray(body.plans)) {
      return NextResponse.json({ error: "Send the plans that can open this tool." }, { status: 400 });
    }

    const plans = normalizeAccessMap({ [slug]: body.plans })[slug] ?? [];
    if (body.plans.length > 0 && plans.length === 0) {
      return NextResponse.json({ error: "Choose at least one valid plan." }, { status: 400 });
    }

    const map = await getToolAccessMap();
    // An empty list is deliberate: the tool is switched off for every plan.
    map[slug] = plans;

    await saveToolAccessMap(map);
    return NextResponse.json({ slug, plans: map[slug] ?? null });
  } catch (error) {
    console.error("[admin/tools/access PATCH]", error);
    return NextResponse.json({ error: "Could not save tool permissions." }, { status: 500 });
  }
}
