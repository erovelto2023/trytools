/** Small browser-side helpers shared by marketplace client components. */

export type ApiResult<T = Record<string, unknown>> = { ok: boolean; status: number; data: T & { error?: string } };

export async function postJson<T = Record<string, unknown>>(url: string, body: unknown, method = "POST"): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Network error. Check your connection and try again." } as T & { error?: string } };
  }
}

export const CART_EVENT = "mkt:cart";
export const WISHLIST_EVENT = "mkt:wishlist";

export function notifyCart(count?: number): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: count }));
}

export function notifyWishlist(ids: string[]): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(WISHLIST_EVENT, { detail: ids }));
}
