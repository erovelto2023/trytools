import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/marketplace/api";
import { listAdminCustomers } from "@/lib/marketplace/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const q = new URL(req.url).searchParams.get("q") ?? "";
  const customers = await listAdminCustomers(q);
  return NextResponse.json({ ok: true, customers }, { headers: { "Cache-Control": "no-store" } });
}
