import ToolAccessManager, { type ToolAccessRow } from "@/components/admin/ToolAccessManager";
import { tools } from "@/lib/tools";
import { accessFor, defaultAccessFor, getToolAccessMap, hasOverride } from "@/lib/tool-access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tools" };

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud";

export default async function AdminToolsPage() {
  const map = await getToolAccessMap();

  const rows: ToolAccessRow[] = tools.map((tool) => ({
    slug: tool.slug,
    name: tool.name,
    description: tool.description,
    category: tool.category,
    plans: accessFor(map, tool.slug),
    defaultPlans: defaultAccessFor(tool.slug),
    overridden: hasOverride(map, tool.slug),
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tools</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
        Every tool on the site, with the membership levels that can open it. Toggle a level to grant or
        revoke access, and copy a promo snippet to share the tool anywhere.
      </p>

      <ToolAccessManager initialRows={rows} siteUrl={siteUrl} />
    </div>
  );
}
