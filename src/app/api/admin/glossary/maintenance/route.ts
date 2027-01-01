import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  backfillAiPrompts,
  deleteSearchGap,
  listAllGlossaryTerms,
  normalizeGlossaryData,
  removeDuplicateGlossaryTerms,
  scrubGlossaryUrls,
  seedDefaultGlossary,
  updateSearchGapStatus,
  verifyYouTubeLinksBatch,
} from "@/lib/glossary";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      action?: string;
      id?: string;
      status?: "pending" | "created" | "dismissed";
      slug?: string;
    };

    switch (body.action) {
      case "seed": {
        const result = await seedDefaultGlossary();
        return NextResponse.json(result);
      }
      case "remove-duplicates": {
        const result = await removeDuplicateGlossaryTerms();
        return NextResponse.json({ message: `Removed ${result.removed} duplicate terms.`, removed: result.removed });
      }
      case "scrub-urls": {
        const result = await scrubGlossaryUrls();
        return NextResponse.json({
          message: `Cleaned ${result.scrubbedFields} links in ${result.updatedTerms} terms.`,
        });
      }
      case "backfill-prompts": {
        const result = await backfillAiPrompts();
        return NextResponse.json({
          message: `Added AI prompts to ${result.updatedCount} terms.`,
        });
      }
      case "normalize": {
        const result = await normalizeGlossaryData();
        return NextResponse.json({ message: `Normalized ${result.updatedCount} terms.` });
      }
      case "verify-videos": {
        const terms = await listAllGlossaryTerms();
        const withVideo = terms
          .filter((term) => term.videoUrl && term.videoUrl.trim())
          .map((term) => ({ id: term.id, term: term.term, videoUrl: term.videoUrl || "" }));
        const result = await verifyYouTubeLinksBatch(withVideo);
        return NextResponse.json({
          message:
            result.brokenCount === 0
              ? `Checked ${result.count} video links. All are working.`
              : `Checked ${result.count} video links. ${result.brokenCount} look broken.`,
          brokenTerms: result.brokenTerms,
        });
      }
      case "gap-status": {
        if (!body.id || !body.status) {
          return NextResponse.json({ error: "Gap id and status are required." }, { status: 400 });
        }
        await updateSearchGapStatus(body.id, body.status, body.slug);
        return NextResponse.json({ ok: true });
      }
      case "gap-delete": {
        if (!body.id) {
          return NextResponse.json({ error: "Gap id is required." }, { status: 400 });
        }
        await deleteSearchGap(body.id);
        return NextResponse.json({ ok: true });
      }
      default:
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }
  } catch (error) {
    console.error("[admin/glossary/maintenance]", error);
    return NextResponse.json({ error: "Maintenance action failed." }, { status: 500 });
  }
}
