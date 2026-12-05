// Campaign event log: persisted with the campaign and streamed over SSE.
import { EventEmitter } from "node:events";
import { getCampaign, updateCampaign, id } from "./store.js";

const bus = new EventEmitter();
bus.setMaxListeners(100);

export function subscribe(campaignId, fn) {
  const handler = (event) => fn(event);
  bus.on(campaignId, handler);
  return () => bus.off(campaignId, handler);
}

export async function emit(campaignId, event) {
  const payload = {
    id: id(),
    at: new Date().toISOString(),
    ...event,
  };
  const campaign = await getCampaign(campaignId);
  if (!campaign) return payload;
  const events = [...(campaign.events || []), payload].slice(-400);
  await updateCampaign(campaignId, { events });
  bus.emit(campaignId, payload);
  return payload;
}
