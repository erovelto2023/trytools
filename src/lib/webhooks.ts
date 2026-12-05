import { createHmac, timingSafeEqual } from "crypto";

export type FlatPayload = Record<string, string>;

/** Flattens nested JSON or form bodies into lower-cased leaf keys. */
export function flattenPayload(value: unknown, depth = 0, out: FlatPayload = {}): FlatPayload {
  if (!value || typeof value !== "object" || depth > 6) return out;

  if (Array.isArray(value)) {
    for (const item of value) flattenPayload(item, depth + 1, out);
    return out;
  }

  for (const [rawKey, rawValue] of Object.entries(value as Record<string, unknown>)) {
    const key = rawKey.toLowerCase();
    if (rawValue === null || rawValue === undefined) continue;
    if (typeof rawValue === "object") {
      flattenPayload(rawValue, depth + 1, out);
      continue;
    }
    if (out[key] === undefined) out[key] = String(rawValue);
  }

  return out;
}

export async function readPayload(
  request: Request
): Promise<{ raw: string; flat: FlatPayload; data: unknown }> {
  const raw = await request.text();
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    try {
      const data: unknown = JSON.parse(raw);
      return { raw, flat: flattenPayload(data), data };
    } catch {
      return { raw, flat: {}, data: {} };
    }
  }

  const flat: FlatPayload = {};
  const form: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(raw)) {
    form[key] = value;
    flat[key.toLowerCase()] = value;
  }
  return { raw, flat, data: form };
}

/** Reads a value at an exact path, e.g. ["data", "product", "id"]. */
export function getPath(source: unknown, path: string[]): string {
  let current: unknown = source;
  for (const key of path) {
    if (!current || typeof current !== "object") return "";
    current = (current as Record<string, unknown>)[key];
  }
  if (typeof current === "string" || typeof current === "number") return String(current);
  return "";
}

export function firstPresent(flat: FlatPayload, keys: string[]): string {
  for (const key of keys) {
    const value = flat[key.toLowerCase()];
    if (value !== undefined && value !== "") return value;
  }
  return "";
}

export function normalizeEventName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s.-]+/g, "_");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Verifies a hex or base64 HMAC signature. Supports plain signatures,
 * `sha256=<hex>` headers and timestamped `t=…,v1=…` headers.
 */
export function verifySignature(raw: string, secret: string, header: string | null): boolean {
  if (!header) return false;

  const parts = header
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  const timestamp = parts
    .map((part) => part.match(/^t=(\d+)$/))
    .find((match): match is RegExpMatchArray => Boolean(match))?.[1];

  const candidates = parts
    .map((part) => (part.includes("=") && !/^t=\d+$/.test(part) ? part.slice(part.indexOf("=") + 1) : part))
    .map((part) => part.replace(/^sha256=/i, "").trim())
    .filter(Boolean);

  const digests = [raw];
  if (timestamp) digests.push(`${timestamp}.${raw}`);

  const expected = digests.flatMap((input) => {
    const hmac = createHmac("sha256", secret).update(input);
    return [hmac.digest("hex"), createHmac("sha256", secret).update(input).digest("base64")];
  });

  return candidates.some((candidate) => expected.some((value) => safeEqual(candidate, value)));
}

export function stableEventId(provider: string, type: string, orderId: string, raw: string): string {
  if (orderId) return `${provider}:${type}:${orderId}`.slice(0, 280);
  const digest = createHmac("sha256", "trytools-event-id").update(raw).digest("hex").slice(0, 40);
  return `${provider}:${type}:${digest}`;
}

export function parseDate(value: string): Date | null {
  if (!value) return null;
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) {
    // Unix seconds vs milliseconds.
    const ms = numeric > 10_000_000_000 ? numeric : numeric * 1000;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
