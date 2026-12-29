import { NextResponse } from "next/server";
import { handleLicenseAction, handleLicenseStatus, preflight } from "@/lib/licensing/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ACTIONS = ["activate", "validate", "deactivate", "transfer", "status"] as const;

export async function OPTIONS() {
  return preflight();
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string }> }
) {
  const { action } = await params;
  if (action === "status") return handleLicenseStatus(request);
  if (action === "activate" || action === "validate" || action === "deactivate" || action === "transfer") {
    return handleLicenseAction(request, action);
  }
  return NextResponse.json(
    { valid: false, code: "not_found", error: "Unknown licensing action." },
    {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, X-App-Key",
      },
    }
  );
}

export { ACTIONS };
