import { NextResponse } from "next/server";
import { MAX_SPEED_BYTES, analyzeHtml, normalizeHttpUrl } from "@/lib/site-tools";

export const dynamic = "force-dynamic";

const TIMEOUT_MS = 15000;
const MAX_HOPS = 5;
const USER_AGENT =
  "Mozilla/5.0 (compatible; TryToolsSpeedCheck/1.0; +https://trytools.example/site-speed)";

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
  return NextResponse.json(
    { error: "The website did not answer within 15 seconds." },
    { status: 502 }
  );
}

export async function GET(request: Request) {
  try {
    const raw = new URL(request.url).searchParams.get("url") ?? "";
    const check = normalizeHttpUrl(raw);
    if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });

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
        return NextResponse.json(
          { error: "This website redirects to an address that cannot be checked." },
          { status: 502 }
        );
      }
      return NextResponse.json(
        { error: "Could not reach this website. Check the address and try again." },
        { status: 502 }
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
      return NextResponse.json(
        { error: "The website closed the connection before the page arrived." },
        { status: 502 }
      );
    } finally {
      clearTimeout(timer);
    }
    const totalMs = performance.now() - started;

    if (!isHtml) {
      return NextResponse.json(
        { error: "This address did not return an HTML page." },
        { status: 502 }
      );
    }

    let text = "";
    try {
      text = new TextDecoder("utf-8", { fatal: false }).decode(body.bytes);
    } catch {
      text = "";
    }

    const html = analyzeHtml(text);
    const encoding = (response.headers.get("content-encoding") ?? "").toLowerCase().trim();

    return NextResponse.json({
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
    });
  } catch {
    return NextResponse.json({ error: "Could not check this website." }, { status: 502 });
  }
}
