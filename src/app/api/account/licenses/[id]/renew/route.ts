import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { getCurrentUser } from "@/lib/auth";
import { clientIp, jsonError, readJson } from "@/lib/marketplace/api";
import { createLicenseRenewal } from "@/lib/marketplace/commerce";
import { overLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** Starts a renewal purchase for one license key owned by the signed-in buyer. */
export async function POST(request: Request, { params }: Params) {
  if (overLimit(`license-renewal:${clientIp(request)}`, 20, 60_000)) {
    return jsonError("Too many renewal attempts. Please wait a moment.", 429);
  }
  const user = await getCurrentUser();
  if (!user) return jsonError("Sign in to renew a license.", 401);

  const { id } = await params;
  if (!isValidObjectId(id)) return jsonError("License not found.", 404);

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request.");
  const provider = String(body.provider ?? "");
  if (provider !== "test" && provider !== "stripe") return jsonError("Choose a payment method.");

  const origin =
    (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/+$/, "") ||
    new URL(request.url).origin;
  const result = await createLicenseRenewal({ licenseId: id, provider, origin });
  if (!result.ok) return jsonError(result.error || "Could not start the renewal.", 400);
  return NextResponse.json(result);
}
