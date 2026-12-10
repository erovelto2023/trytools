import { NextResponse } from "next/server";
import { searchTools, suggestSearch, tools } from "@/lib/tools";

/**
 * Search for the header and the home page. The catalog stays on the server, so
 * the browser does not download every tool.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").slice(0, 120);
  const limit = Math.min(20, Math.max(1, Number(searchParams.get("limit")) || 8));

  const matches = searchTools(query);
  const results = matches.slice(0, limit).map((tool) => ({
    slug: tool.slug,
    name: tool.name,
    description: tool.description,
    category: tool.category,
    icon: tool.icon,
  }));

  return NextResponse.json({
    results,
    total: matches.length,
    toolCount: tools.length,
    suggestion: matches.length === 0 ? suggestSearch(query) : null,
  });
}
