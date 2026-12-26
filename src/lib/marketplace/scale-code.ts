/**
 * Reads ScalePay checkout code pasted by an administrator.
 *
 * Supported inputs (all copied from ScalePay):
 *  - Checkout link: https://scalepay.gg/checkout/<campaignId>?flowId=<flowId>&cardId=<cardId>
 *  - Embed code:    <div data-scalegg-checkout data-campaign="…" data-flow="…" data-card="…"></div><script …>
 *  - Iframe code:   <iframe src="https://scalepay.gg/checkout/<campaignId>?flowId=…&cardId=…&embed=true">
 *
 * Pure module: no database or framework imports, so it is unit tested directly.
 */

export type ScaleCode = {
  campaignId: string;
  flowId: string;
  cardId: string;
  checkoutUrl: string;
};

export type ScaleCodeResult = { ok: true; code: ScaleCode } | { ok: false; error: string };

const ID_RE = /^[A-Za-z0-9_-]{4,200}$/;

function cleanId(value: unknown): string {
  const id = String(value ?? "").trim().slice(0, 200);
  return ID_RE.test(id) ? id : "";
}

/** Builds a clean ScalePay checkout link from its three IDs. */
export function buildScaleCheckoutUrl(campaignId: string, flowId = "", cardId = ""): string {
  const params = new URLSearchParams();
  if (flowId) params.set("flowId", flowId);
  if (cardId) params.set("cardId", cardId);
  const query = params.toString();
  return `https://scalepay.gg/checkout/${encodeURIComponent(campaignId)}${query ? `?${query}` : ""}`;
}

function fromUrl(raw: string, clean = false): ScaleCodeResult {
  const text = raw.trim().replace(/&amp;/gi, "&");
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { ok: false, error: "The ScalePay checkout link is not a valid URL." };
  }
  if (url.protocol !== "https:") {
    return { ok: false, error: "The ScalePay checkout link must start with https://" };
  }
  const host = url.hostname.toLowerCase();
  if (host !== "scalepay.gg" && !host.endsWith(".scalepay.gg")) {
    return { ok: false, error: "The checkout link must be a ScalePay link (https://scalepay.gg/checkout/…)." };
  }
  const match = url.pathname.match(/\/checkout\/([^/?#]+)\/?$/i);
  const campaignId = cleanId(match ? decodeURIComponent(match[1]) : "");
  if (!campaignId) {
    return { ok: false, error: "This does not look like a ScalePay checkout link (https://scalepay.gg/checkout/…)." };
  }
  const flowId = cleanId(url.searchParams.get("flowId") ?? url.searchParams.get("flowid") ?? "");
  const cardId = cleanId(url.searchParams.get("cardId") ?? url.searchParams.get("cardid") ?? "");
  /* Plain links are kept exactly as pasted (so extra options such as coupon=CODE keep working); iframe links are rebuilt clean. */
  const checkoutUrl = clean ? buildScaleCheckoutUrl(campaignId, flowId, cardId) : text;
  return { ok: true, code: { campaignId, flowId, cardId, checkoutUrl } };
}

function htmlAttr(html: string, name: string): string {
  const re = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = html.match(re);
  if (!match) return "";
  return String(match[1] ?? match[2] ?? match[3] ?? "").replace(/&amp;/gi, "&").trim();
}

/** Reads a ScalePay checkout link, embed code or iframe code into its IDs and a clean link. */
export function parseScaleCode(input: string): ScaleCodeResult {
  const raw = String(input ?? "").trim();
  if (!raw) return { ok: false, error: "Paste the ScalePay checkout link or the embed code." };
  if (raw.length > 4000) return { ok: false, error: "The ScalePay code is too long. Paste only the checkout link or the embed code." };

  if (raw.includes("<")) {
    if (/<\s*iframe/i.test(raw)) {
      const src = htmlAttr(raw, "src");
      if (!src) return { ok: false, error: "The iframe code has no src link." };
      return fromUrl(src, true);
    }
    const campaignId = cleanId(htmlAttr(raw, "data-campaign"));
    const flowId = cleanId(htmlAttr(raw, "data-flow"));
    const cardId = cleanId(htmlAttr(raw, "data-card"));
    if (!campaignId) {
      return { ok: false, error: "Could not find data-campaign in the ScalePay embed code. Paste the full embed code from ScalePay." };
    }
    return { ok: true, code: { campaignId, flowId, cardId, checkoutUrl: buildScaleCheckoutUrl(campaignId, flowId, cardId) } };
  }

  const link = raw.replace(/^[\s"'<]+|[\s"'>]+$/g, "");
  return fromUrl(link);
}
