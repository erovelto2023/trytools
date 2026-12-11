// Files a finished Invoke generation where it was requested: a campaign's
// visual library, a book's cover, or a Pinterest pin. Loaded once at boot so
// the handler is registered before any job can complete.
import { onAssetReady } from "./invoke.js";
import { getCampaign, updateCampaign } from "./store.js";
import { attachBookCover } from "./books.js";
import { attachPinImage } from "./pinterest.js";
import { emit } from "./events.js";

const summary = (asset) => ({
  assetId: asset.id,
  url: asset.url,
  prompt: asset.prompt,
  model: asset.model,
  width: asset.width,
  height: asset.height,
  seed: asset.seed,
  createdAt: asset.createdAt,
});

onAssetReady(async (asset, job) => {
  const target = job.target;
  if (!target) return;

  if (target.type === "campaign") {
    const campaign = await getCampaign(target.id);
    if (!campaign) return;
    const image = { ...summary(asset), label: job.targetLabel || "" };
    const images = [image, ...(campaign.images || [])].slice(0, 60);
    await updateCampaign(campaign.id, { images });
    await emit(campaign.id, {
      type: "agent.image",
      name: "Image Creator",
      accent: "#7c5cff",
      message: `Generated an image for this campaign: ${asset.prompt.slice(0, 120)}`,
      url: asset.url,
      width: asset.width,
      height: asset.height,
    });
    return;
  }

  if (target.type === "book") {
    await attachBookCover(target.id, { ...summary(asset), label: job.targetLabel || "" });
    return;
  }

  if (target.type === "pin") {
    await attachPinImage(target.id, { ...summary(asset) });
  }
});
