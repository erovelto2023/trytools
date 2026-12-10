import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dbConnect } from "@/lib/mongodb";
import { LandingPage } from "@/lib/models";
import { getPageTemplate, normalizeSlug, slugCandidate, slugProblem } from "@/lib/pages";
import { serializePage } from "@/lib/serialize";

export const dynamic = "force-dynamic";

async function availableSlug(base: string): Promise<string> {
  const seed = normalizeSlug(base) || "page";
  for (let attempt = 1; attempt <= 80; attempt += 1) {
    const candidate = slugCandidate(seed, attempt);
    if (slugProblem(candidate)) continue;
    const taken = await LandingPage.exists({ slug: candidate });
    if (!taken) return candidate;
  }
  return `${seed.slice(0, 60)}-${Date.now().toString(36)}`;
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    await dbConnect();
    const docs = await LandingPage.find().sort({ updatedAt: -1 }).lean();
    return NextResponse.json({ pages: docs.map(serializePage) });
  } catch (error) {
    console.error("[admin/pages GET]", error);
    return NextResponse.json({ error: "Could not load pages." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const template = getPageTemplate(String(body.template ?? "blank")) ?? getPageTemplate("blank")!;
    const draft = template.build();

    const title = String(body.title ?? "").trim().slice(0, 160) || draft.title || template.name;
    const requestedSlug = String(body.slug ?? "").trim();

    await dbConnect();
    const slug = await availableSlug(requestedSlug || title);
    const doc = await LandingPage.create({ ...draft, title, slug });

    return NextResponse.json({ page: serializePage(doc) }, { status: 201 });
  } catch (error) {
    console.error("[admin/pages POST]", error);
    return NextResponse.json({ error: "Could not create the page." }, { status: 500 });
  }
}
