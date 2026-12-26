import { NextResponse } from "next/server";
import { requireAdmin, type SessionUser } from "@/lib/auth";

/** Returns the admin or a ready 401/403 JSON response. */
export async function requireAdminApi(): Promise<{ ok: true; admin: SessionUser } | { ok: false; response: NextResponse }> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, response: NextResponse.json({ error: "Administrator access is required." }, { status: 403 }) };
  return { ok: true, admin };
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export function clientIp(req: Request): string {
  const headers = req.headers;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim().slice(0, 80);
  return (headers.get("x-real-ip") || "local").slice(0, 80);
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = await req.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}
