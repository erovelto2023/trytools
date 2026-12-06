import { NextResponse } from "next/server";

export function unauthorized() {
  return NextResponse.json({ error: "Sign in to save word lists, puzzles and books." }, { status: 401 });
}

export function notFound() {
  return NextResponse.json({ error: "Not found." }, { status: 404 });
}

export function tooLarge() {
  return NextResponse.json(
    { error: "That save is too large. Use a smaller image or fewer decorative pages." },
    { status: 413 }
  );
}

export function payloadFits(value: unknown): boolean {
  try {
    return JSON.stringify(value).length <= 3_500_000;
  } catch {
    return false;
  }
}

export function cleanWords(value: unknown, limit = 200): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((word) => String(word ?? "").trim())
    .filter((word) => word.length > 0)
    .map((word) => word.slice(0, 60))
    .slice(0, limit);
}

export function cleanName(value: unknown, fallback: string, max = 80): string {
  const name = String(value ?? "").trim().slice(0, max);
  return name || fallback;
}
