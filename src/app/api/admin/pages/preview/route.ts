import { requireAdmin } from "@/lib/auth";
import { renderPage } from "@/lib/page-render";
import { sanitizePage } from "@/lib/pages";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return new Response("Admin access required.", { status: 403 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const page = sanitizePage(body);
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const html = renderPage(page, { siteUrl });

    return new Response(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    console.error("[admin/pages preview]", error);
    return new Response("Could not render the preview.", { status: 500 });
  }
}
