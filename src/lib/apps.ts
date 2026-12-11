/**
 * Apps that keep their own project folder but run inside this site. Quest Forge
 * is built into the site and served at /studio; CampaignLane runs inside the
 * site's server and is served at /campaignlane. Neither one needs a second
 * server, a second port or a second deploy.
 */
export type ConnectedApp = {
  id: string;
  name: string;
  /** Address inside this site. */
  origin: string;
  /** Path opened after the origin. */
  framePath: string;
  /** The app's own project folder, relative to this repo. */
  sourcePath: string;
  /** One line describing where the app comes from. */
  summary: string;
};

/** True when an address points at the computer that runs the server. */
function isLoopback(value: string): boolean {
  try {
    const host = new URL(value).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  } catch {
    return false;
  }
}

const studioUrl = (process.env.NEXT_PUBLIC_STUDIO_URL || "").trim();
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
/* A hosted page cannot load the studio from the visitor's own computer. */
const hosted = Boolean(siteUrl) && !isLoopback(siteUrl);
const studioOrigin = studioUrl && !(isLoopback(studioUrl) && hosted) ? studioUrl : "/studio";

export const adventureStudio: ConnectedApp = {
  id: "adventure-game-studio",
  name: "Quest Forge",
  origin: studioOrigin,
  framePath: "",
  sourcePath: "apps/adventure-game-studio",
  summary:
    "Quest Forge is a Vite + React app kept in apps/adventure-game-studio. The site serves its build at /studio, so the whole studio runs here — no second server and no extra port.",
};

export const campaignLane: ConnectedApp = {
  id: "campaignlane",
  name: "CampaignLane",
  origin: "/campaignlane",
  framePath: "/#/dashboard",
  sourcePath: "apps/campaignlane",
  summary:
    "CampaignLane is a marketing studio kept in apps/campaignlane. Its server runs inside this site's server and is served at /campaignlane, so it starts with the site. Generation goes through OpenRouter, so it needs no local models.",
};
