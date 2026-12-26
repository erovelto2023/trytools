"use client";

import { useEffect, useRef } from "react";

/**
 * Inline ScalePay checkout. Same markup as ScalePay's embed snippet:
 * the container div is on the page, then the ScalePay embed script runs and
 * fills it. The script is added on mount so the checkout also loads after
 * client-side navigation between marketplace pages.
 */
export default function ScalePayEmbed({
  campaignId,
  flowId,
  cardId,
}: {
  campaignId: string;
  flowId: string;
  cardId: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const script = document.createElement("script");
    script.src = "https://scalepay.gg/embed/checkout.js";
    script.async = true;
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, [campaignId, flowId, cardId]);

  return (
    <div ref={hostRef} className="w-full overflow-hidden rounded-2xl bg-white p-1">
      <div data-scalegg-checkout data-campaign={campaignId} data-flow={flowId} data-card={cardId} />
    </div>
  );
}
