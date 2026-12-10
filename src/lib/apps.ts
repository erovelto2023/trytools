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
};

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
};

export const clickCampaigns: ConnectedApp = {
  id: "clickcampaigns",
  name: "ClickCampaigns",
  origin: process.env.NEXT_PUBLIC_CLICKCAMPAIGNS_URL || "http://127.0.0.1:4000",
  healthPath: "/api/health",
  framePath: "/#/dashboard",
  sourcePath: "apps/clickcampaigns",
  startCommand: "npm start",
  summary:
    "ClickCampaigns is its own Express server, kept as a full copy in apps/clickcampaigns, with generation going through OpenRouter so it runs on a hosted server with no local models. This page connects to the server it runs; the site itself has no second copy.",
};

export const weddingPlanner: ConnectedApp = {
  id: "wedding-planner",
  name: "AURA Wedding Planner",
  // The planner is a Next.js app with its own database and its own sign-in.
  // Set NEXT_PUBLIC_WEDDING_URL to the address it runs on.
  origin: process.env.NEXT_PUBLIC_WEDDING_URL || "http://127.0.0.1:3200",
  healthPath: "/login",
  framePath: "",
  sourcePath: "apps/wedding-planner",
  startCommand: "npm run dev",
  summary:
    "AURA Wedding Planner is its own Next.js app, kept in apps/wedding-planner, with its own MongoDB data and its own sign-in. This page connects to the server that runs from that folder; the planner is not folded into this site.",
};

export const connectedApps = [adventureStudio, clickCampaigns, weddingPlanner];
