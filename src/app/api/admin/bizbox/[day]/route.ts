import { NextResponse } from "next/server";
import { jsonError, readJson, requireAdminApi } from "@/lib/marketplace/api";
import { CONTENT_KEYS, cleanFields } from "@/lib/bizbox/content";
import { isValidBizBoxDay } from "@/lib/bizbox/release";
import { resetBizBoxOverride, saveBizBoxOverride } from "@/lib/bizbox/db";

export const dynamic = "force-dynamic";

const MAX_FIELD_CHARS = 120_000;

/** Saves the admin's edits for one day. Missing keys keep their current state. */
export async function PUT(request: Request, ctx: { params: Promise<{ day: string }> }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { day: dayParam } = await ctx.params;
  const day = Number(dayParam);
  if (!isValidBizBoxDay(day)) return jsonError("That box day does not exist.", 404);

  const body = await readJson(request);
  if (!body) return jsonError("Send the box fields as JSON.");

  const fields = cleanFields(body.fields ?? body);
  if (Object.keys(fields).length === 0) return jsonError("There are no fields to save.");

  if (typeof fields.title === "string" && !fields.title.trim()) {
    return jsonError("The business name cannot be empty.");
  }
  if (typeof fields.videoUrl === "string" && fields.videoUrl.trim() && !/^https?:\/\//i.test(fields.videoUrl.trim())) {
    return jsonError("The video link must start with http:// or https://.");
  }
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === "string" && value.length > MAX_FIELD_CHARS && (CONTENT_KEYS as readonly string[]).includes(key)) {
      return jsonError(`${key} is too long. Keep it under ${MAX_FIELD_CHARS.toLocaleString()} characters.`);
    }
  }
  if (typeof fields.title === "string") fields.title = fields.title.trim().slice(0, 160);
  if (typeof fields.videoUrl === "string") fields.videoUrl = fields.videoUrl.trim().slice(0, 600);

  try {
    await saveBizBoxOverride(day, fields, auth.admin.email);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/bizbox PUT]", error);
    return jsonError("Could not save the box. Try again.", 500);
  }
}

/** Removes all admin edits for one day and goes back to the generated content. */
export async function DELETE(_request: Request, ctx: { params: Promise<{ day: string }> }) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { day: dayParam } = await ctx.params;
  const day = Number(dayParam);
  if (!isValidBizBoxDay(day)) return jsonError("That box day does not exist.", 404);

  try {
    await resetBizBoxOverride(day);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin/bizbox DELETE]", error);
    return jsonError("Could not reset the box. Try again.", 500);
  }
}
