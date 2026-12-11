/**
 * Apps that live in their own project folders and are only connected to by this
 * site. Each one keeps its own source, dependencies and server; this file holds
 * the address the site connects to, so hosting an app on the web later is a
 * single env var (see .env.example) rather than a code change.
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

/** True for a loopback address, which only the same computer can reach. */
function isLocalOrigin(origin: string): boolean {
  if (origin.startsWith("/")) return false;
  try {
    const host = new URL(origin).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  } catch {
    return false;
  }
}

const campaignLaneUrl = (process.env.NEXT_PUBLIC_CAMPAIGNLANE_URL || "").trim();

export const adventureStudio: ConnectedApp = {
  id: "adventure-game-studio",
  name: "Quest Forge",
  // The site serves the built studio at /studio on the same domain. Set
  // NEXT_PUBLIC_STUDIO_URL=http://localhost:5199 to load a studio you are editing.
  origin: process.env.NEXT_PUBLIC_STUDIO_URL || "/studio",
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
  origin: campaignLaneUrl,
  healthPath: "/api/health",
  framePath: "/#/dashboard",
  sourcePath: "apps/campaignlane",
  startCommand: "npm start",
  summary:
    "CampaignLane is its own Express server, kept as a full copy in apps/campaignlane, with generation going through OpenRouter so it runs on a hosted server with no local models. This page connects to the server it runs; the site itself has no second copy.",
  configured: campaignLaneUrl.length > 0,
  local: isLocalOrigin(campaignLaneUrl),
  urlEnvVar: "NEXT_PUBLIC_CAMPAIGNLANE_URL",
};

export const connectedApps = [adventureStudio, campaignLane];
