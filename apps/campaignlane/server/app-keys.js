// Reads a signed-in user's saved key from TryTools. The app receives a
// short-lived token in its frame URL and sends it as x-tt-token; this module
// trades that token for the key on the server. The key is cached in memory for
// a few minutes and never written to disk.
const TRYTOOLS_URL = (process.env.TRYTOOLS_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const CACHE_MS = 10 * 60 * 1000;

const cache = new Map();

export async function appKey(provider, token) {
  const clean = String(token || "").trim();
  if (!clean) return "";

  const id = `${provider}:${clean}`;
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.key;

  try {
    const res = await fetch(`${TRYTOOLS_URL}/api/account/keys/${encodeURIComponent(provider)}`, {
      headers: { authorization: `Bearer ${clean}` },
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) {
      const body = await res.json();
      if (body.key) {
        cache.set(id, { key: body.key, at: Date.now() });
        return body.key;
      }
    }
  } catch {
    // No key: the caller decides whether a server key is a fallback.
  }
  return "";
}
