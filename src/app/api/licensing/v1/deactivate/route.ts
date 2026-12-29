import { handleLicenseAction, preflight } from "@/lib/licensing/api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function OPTIONS() {
  return preflight();
}

export async function POST(request: Request) {
  return handleLicenseAction(request, "deactivate");
}
