/**
 * Apps that keep their own project folder but run inside this site. Quest Forge
 * is built into the site and served at /studio; CampaignLane runs inside the
 * site's server and is served at /campaignlane. Neither one needs a second
 * server, a second port or a second deploy.
 */
export type ConnectedApp = {
  id: string;
  name: string;
  /** Origin the site loads the app from — a local port today, a hosted URL later. */
  origin: string;
  /** Path probed to decide whether the app is reachable. */
  healthPath: string;
  /** Path opened inside the frame. */
  framePath: string;
  /** The app's own project folder, relative to this repo. */
  sourcePath: string;
  /** Command that starts the app from its own folder. */
  startCommand: string;
  /** One line describing where the app comes from. */
  summary: string;
  /** False when no address is set, so the page explains the missing setting. */
  configured: boolean;
  /** True when the address is this computer, so the steps can mention a local start. */
  local: boolean;
  /** Env var that holds the app's address. */
  urlEnvVar: string;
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
/* A hosted page cannot load an app from the visitor's own computer, so ignore
 * a loopback studio address there and use the build this site already serves. */
const studioOrigin =
  studioUrl && !(isLoopback(studioUrl) && !isLoopback(siteUrl)) ? studioUrl : "/studio";

export const adventureStudio: ConnectedApp = {
  id: "adventure-game-studio",
  name: "Quest Forge",
  // The site serves the built studio at /studio on the same domain. Set
  // NEXT_PUBLIC_STUDIO_URL=http://localhost:5199 to load a studio you are editing.
  origin: studioOrigin,
  healthPath: "",
  framePath: "",
  sourcePath: "apps/adventure-game-studio",
  startCommand: "npm run dev",
  summary:
    "Quest Forge is its own Vite + React app, kept in apps/adventure-game-studio. This site serves its build at /studio, so the whole studio runs here — no second server and no extra port.",
  configured: true,
  local: false,
  urlEnvVar: "NEXT_PUBLIC_STUDIO_URL",
};

export const campaignLane: ConnectedApp = {
  id: "campaignlane",
  name: "CampaignLane",
  // Served by this site's own server, so it needs no address and no second app.
  origin: "/campaignlane",
  healthPath: "/api/health",
  framePath: "/#/dashboard",
  sourcePath: "apps/campaignlane",
  startCommand: "npm run dev",
  summary:
    "CampaignLane is a marketing studio kept in apps/campaignlane. Its server is part of this site's server, so it is served at /campaignlane and starts with the site. Generation goes through OpenRouter, so it needs no local models.",
  configured: true,
  local: false,
  urlEnvVar: "",
};

export const connectedApps = [adventureStudio, campaignLane];
