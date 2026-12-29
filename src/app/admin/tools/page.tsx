import Link from "next/link";
import ToolAccessManager, { type ToolAccessRow } from "@/components/admin/ToolAccessManager";
import { allTools } from "@/lib/tools";
import {
  accessFor,
  defaultAccessFor,
  getToolAccessMap,
  getToolExportMap,
  hasOverride,
} from "@/lib/tool-access";
import { DEFAULT_EXPORT_RULE, exportRuleFor, hasExportOverride } from "@/lib/tool-exports";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tools" };

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud";

export default async function AdminToolsPage() {
  const [map, exportMap] = await Promise.all([getToolAccessMap(), getToolExportMap()]);

  const rows: ToolAccessRow[] = allTools.map((tool) => ({
    slug: tool.slug,
    name: tool.name,
    description: tool.description,
    category: tool.category,
    plans: accessFor(map, tool.slug),
    defaultPlans: defaultAccessFor(tool.slug),
    exports: exportRuleFor(exportMap, tool.slug),
    defaultExports: DEFAULT_EXPORT_RULE,
    overridden: hasOverride(map, tool.slug),
    exportOverridden: hasExportOverride(exportMap, tool.slug),
  }));

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Tools</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
        Every tool on the site, with the membership levels that can open it. Toggle a level to grant or
        revoke access. The saving switches decide who can download a PDF or image from the tool.
      </p>

      <Link href="/admin/tools/import" className="btn-secondary mt-4">
        Import tools
      </Link>

      <ToolAccessManager initialRows={rows} siteUrl={siteUrl} />
    </div>
  );
}
