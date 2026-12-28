import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { overLimit } from "@/lib/rate-limit";
import {
  MAX_SPEED_BYTES,
  analyzeHtml,
  createTtlCache,
  normalizeHttpUrl,
  type SpeedReport,
} from "@/lib/site-tools";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TIMEOUT_MS = 15000;
const MAX_HOPS = 5;
const USER_LIMIT_PER_MINUTE = 10;
const USER_LIMIT_PER_HOUR = 60;
const IP_LIMIT_PER_MINUTE = 60;
const CACHE_TTL_MS = 5 * 60_000;
const CACHE_MAX_ENTRIES = 200;
const USER_AGENT =
  "Mozilla/5.0 (compatible; TryToolsSpeedCheck/1.0; +https://trytools.example/site-speed)";
const NO_STORE = { "Cache-Control": "private, no-store" } as const;

/* The result describes a public page, so the same address can share one short-lived entry. */
const speedCache = createTtlCache<SpeedReport>(CACHE_TTL_MS, CACHE_MAX_ENTRIES);

function jsonResponse(body: unknown, status: number, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim().slice(0, 80);
  return (request.headers.get("x-real-ip") || "local").slice(0, 80);
}

class RedirectError extends Error {}

/**
 * Follows up to five redirects by hand, so every new address is checked
 * against the public-host rules before the server requests it.
 */
async function fetchPublicPage(startUrl: string, signal: AbortSignal): Promise<{
  response: Response;
  finalUrl: string;
}> {
  let current = startUrl;
  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    const response = await fetch(current, {
      method: "GET",
      redirect: "manual",
      signal,
      cache: "no-store",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
        "Accept-Language": "en",
      },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) return { response, finalUrl: current };
      let nextRaw: string;
      try {
        nextRaw = new URL(location, current).toString();
      } catch {
        throw new RedirectError("bad redirect");
      }
      const nextCheck = normalizeHttpUrl(nextRaw);
      if (!nextCheck.ok) throw new RedirectError("blocked redirect");
      current = nextCheck.url;
      continue;
    }
    return { response, finalUrl: current };
  }
  throw new RedirectError("too many redirects");
}

/** Reads the body but stops at the size cap. */
async function readCapped(
  response: Response,
  limit: number
): Promise<{ bytes: Uint8Array; truncated: boolean }> {
  if (!response.body) return { bytes: new Uint8Array(0), truncated: false };
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value || value.length === 0) continue;
    if (total + value.length > limit) {
      const room = limit - total;
      if (room > 0) {
        chunks.push(value.slice(0, room));
        total += room;
      }
      truncated = true;
      try {
        await reader.cancel();
      } catch {
        // The stream may already be closed.
      }
      break;
    }
    chunks.push(value);
    total += value.length;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return { bytes, truncated };
}

function timeoutError() {
  return jsonResponse({ error: "The website did not answer within 15 seconds." }, 502);
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return jsonResponse({ error: "Sign in to check a website." }, 401);
    }

    const ip = clientIp(request);
    if (
      overLimit(`site-speed:ip:${ip}`, IP_LIMIT_PER_MINUTE, 60_000) ||
      overLimit(`site-speed:min:${user.id}`, USER_LIMIT_PER_MINUTE, 60_000)
    ) {
      return jsonResponse(
        { error: "Too many speed checks. Wait a minute and try again." },
        429,
        { "Retry-After": "60" }
      );
    }
    if (overLimit(`site-speed:hour:${user.id}`, USER_LIMIT_PER_HOUR, 60 * 60_000)) {
      return jsonResponse(
        { error: "You reached the hourly limit for speed checks. Try again later." },
        429,
        { "Retry-After": "600" }
      );
    }

    const raw = new URL(request.url).searchParams.get("url") ?? "";
    const check = normalizeHttpUrl(raw);
    if (!check.ok) return jsonResponse({ error: check.error }, 400);

    const cached = speedCache.get(check.url);
    if (cached) {
      return jsonResponse(cached, 200, { "X-Site-Speed-Cache": "HIT" });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    const started = performance.now();

    let response: Response;
    let finalUrl: string;
    try {
      const fetched = await fetchPublicPage(check.url, controller.signal);
      response = fetched.response;
      finalUrl = fetched.finalUrl;
    } catch (caught) {
      clearTimeout(timer);
      if (controller.signal.aborted) return timeoutError();
      if (caught instanceof RedirectError) {
        return jsonResponse(
          { error: "This website redirects to an address that cannot be checked." },
          502
        );
      }
      return jsonResponse(
        { error: "Could not reach this website. Check the address and try again." },
        502
      );
    }
    const ttfbMs = performance.now() - started;

    const contentType = response.headers.get("content-type") ?? "";
    const isHtml = !contentType || /html|xml/i.test(contentType);

    let body: { bytes: Uint8Array; truncated: boolean };
    try {
      body = await readCapped(response, MAX_SPEED_BYTES);
    } catch {
      clearTimeout(timer);
      if (controller.signal.aborted) return timeoutError();
      return jsonResponse(
        { error: "The website closed the connection before the page arrived." },
        502
      );
    } finally {
      clearTimeout(timer);
    }
    const totalMs = performance.now() - started;

    if (!isHtml) {
      return jsonResponse({ error: "This address did not return an HTML page." }, 502);
    }

    let text = "";
    try {
      text = new TextDecoder("utf-8", { fatal: false }).decode(body.bytes);
    } catch {
      text = "";
    }

    const html = analyzeHtml(text);
    const encoding = (response.headers.get("content-encoding") ?? "").toLowerCase().trim();

    const payload: SpeedReport = {
      url: check.url,
      finalUrl,
      status: response.status,
      ttfbMs: Math.round(ttfbMs),
      totalMs: Math.round(totalMs),
      bytes: body.bytes.length,
      encoding: encoding || "none",
      contentType,
      cacheControl: response.headers.get("cache-control") ?? "",
      truncated: body.truncated,
      html,
    };
    speedCache.set(check.url, payload);
    return jsonResponse(payload, 200, { "X-Site-Speed-Cache": "MISS" });
  } catch {
    return jsonResponse({ error: "Could not check this website." }, 502);
  }
}
