import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { isPlanId } from "@/lib/plans";
import { isBizBoxCalendarId, isValidStartDate, normalizeSettings } from "@/lib/bizbox/release";
import { saveBizBoxSettings } from "@/lib/bizbox/db";

export const dynamic = "force-dynamic";

/** Saves the release start date, the plan that can open a box and the daily calendar. */
export async function PUT(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = await readJson(request);
  if (!body) return jsonError("Send the settings as JSON.");
  if (!isValidStartDate(body.startDate)) return jsonError("Pick a real start date.");
  if (!isPlanId(body.minPlan)) return jsonError("Pick a valid plan.");
  if (!isBizBoxCalendarId(body.calendar)) return jsonError("Pick a valid calendar.");

  const settings = normalizeSettings({
    startDate: body.startDate,
    minPlan: body.minPlan,
    calendar: body.calendar,
  });
  try {
    await saveBizBoxSettings(settings);
    return NextResponse.json({ ok: true, settings });
  } catch (error) {
    console.error("[admin/bizbox/settings PUT]", error);
    return jsonError("Could not save the settings. Try again.", 500);
  }
}
