import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { logAudit, saveSettings } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const body = await readJson(req);
  if (!body) return jsonError("Invalid request.");
  const result = await saveSettings(body);
  if (!result.ok) return jsonError(result.error || "Could not save settings.");
  await logAudit(auth.admin.email, "settings.update", "settings", "default", Object.keys(body).join(",").slice(0, 200));
  return NextResponse.json({ ok: true, settings: result.settings });
}
