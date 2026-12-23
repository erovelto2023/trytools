import { dbConnect } from "@/lib/mongodb";
import { LandingPage } from "@/lib/models";
import { renderPage, renderStatusPage } from "@/lib/page-render";
import { getBannerAffiliates, getFloatingAffiliates } from "@/lib/affiliates";
import { nextBannerIndex } from "@/lib/affiliate-pages";
import { serializePage } from "@/lib/serialize";

export const dynamic = "force-dynamic";

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/i;

function htmlResponse(html: string, status: number, extraHeaders: Record<string, string> = {}) {
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      ...extraHeaders,
    },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const slug = decodeURIComponent(rawSlug ?? "").toLowerCase();

  if (!SLUG_PATTERN.test(slug)) {
    return htmlResponse(
      renderStatusPage({
        status: 404,
        title: "Page not found",
        message: "This address does not exist on TryTools.",
      }),
      404,
      { "x-robots-tag": "noindex" }
    );
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  try {
    await dbConnect();
    const doc = await LandingPage.findOne({ slug, status: "published" }).lean();

    if (!doc) {
      return htmlResponse(
        renderStatusPage({
          status: 404,
          title: "Page not found",
          message: "This page may have been moved, unpublished, or never existed.",
        }),
        404,
        { "x-robots-tag": "noindex" }
      );
    }

    // Views are best-effort: a failed counter must never break the page.
    void LandingPage.updateOne({ _id: doc._id }, { $inc: { views: 1 } }).catch(() => undefined);

    const page = serializePage(doc);
    const [affiliates, banners] = await Promise.all([
      getFloatingAffiliates("landing"),
      getBannerAffiliates(),
    ]);
    const bannerIndex = nextBannerIndex(banners.length);
    return htmlResponse(
      renderPage(page, { siteUrl, affiliates, banners, bannerIndex }),
      200,
      page.noindex ? { "x-robots-tag": "noindex" } : {}
    );
  } catch (error) {
    console.error("[page by slug]", error);
    return htmlResponse(
      renderStatusPage({
        status: 500,
        title: "Page unavailable",
        message: "This page could not be loaded right now. Please try again in a moment.",
      }),
      500,
      { "x-robots-tag": "noindex" }
    );
  }
}
