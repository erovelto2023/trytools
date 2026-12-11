/**
 * One server for the whole product.
 *
 * Next.js answers every request. CampaignLane is mounted at /campaignlane in the
 * same process, so it has no port, no address and no second deploy of its own.
 * The tool page opens it in a frame, and its API is at /campaignlane/api.
 *
 * `npm run dev` runs this file with --dev. `npm start` runs it for real.
 */
import { createServer } from "node:http";
import path from "node:path";

/* Set the mode before Next.js loads, so it picks production or development. */
const dev = process.argv.includes("--dev");
if (!process.env.NODE_ENV) process.env.NODE_ENV = dev ? "development" : "production";
const { default: next } = await import("next");

const hostname = process.env.HOST || (dev ? "127.0.0.1" : "0.0.0.0");
const port = Number(process.env.PORT) || 3000;

const app = next({ dev });
const handle = app.getRequestHandler();

await app.prepare();
const handleUpgrade = app.getUpgradeHandler();

/* CampaignLane runs here, not on its own port. Its files stay in its folder. */
process.env.CAMPAIGNLANE_EMBEDDED = "1";
process.env.CAMPAIGNLANE_DATA ||= path.join(process.cwd(), "apps", "campaignlane", "data");

let campaignLane = null;
try {
  ({ app: campaignLane } = await import("./apps/campaignlane/server/index.js"));
} catch (error) {
  /* A broken studio must not stop the whole site: the tool page shows a retry card. */
  console.error("[campaignlane] it did not start, so the site runs without it:", error.message);
}

const PREFIX = "/campaignlane";

const server = createServer((req, res) => {
  const url = req.url || "/";
  const isLane = url === PREFIX || url.startsWith(`${PREFIX}/`) || url.startsWith(`${PREFIX}?`);

  if (!isLane) {
    handle(req, res);
    return;
  }

  if (!campaignLane) {
    res.statusCode = 503;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("CampaignLane is not available. Check the app log on the server.");
    return;
  }

  /* Express needs the mount path removed before it matches its routes. */
  req.url = url.slice(PREFIX.length) || "/";
  campaignLane(req, res, () => handle(req, res));
});

/* Live reload uses a WebSocket. Next.js owns every socket. */
server.on("upgrade", (req, socket, head) => {
  const url = req.url || "/";
  if (url === PREFIX || url.startsWith(`${PREFIX}/`)) {
    socket.destroy();
    return;
  }
  handleUpgrade(req, socket, head);
});

server.listen(port, hostname, () => {
  console.log(`\n  TryTools ready on http://${hostname}:${port}`);
  console.log(`  CampaignLane runs inside this app at ${PREFIX}\n`);
});
