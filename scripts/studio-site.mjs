/**
 * Put Quest Forge into this site, so a hosted deploy serves it from /studio
 * with no second server and no extra port.
 *
 * Runs before `next build` (the `prebuild` script). It builds the studio when
 * its own dependencies are installed, then copies the build to public/studio.
 */
import { spawnSync } from "node:child_process";
import { access, cp, rm } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const app = path.join(root, "apps", "adventure-game-studio");
const dist = path.join(app, "dist");
const target = path.join(root, "public", "studio");

const exists = async (location) => {
  try {
    await access(location);
    return true;
  } catch {
    return false;
  }
};

if (await exists(path.join(app, "node_modules"))) {
  console.log("[studio] building Quest Forge for /studio");
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  /* A relative path has no spaces, so a Windows shell keeps it in one piece. */
  const prefix = path.relative(root, app);
  const result = spawnSync(npm, ["--prefix", prefix, "run", "build:site"], {
    stdio: "inherit",
    /* Windows needs a shell to start npm.cmd. */
    shell: process.platform === "win32",
  });
  if (result.error) console.error("[studio]", result.error.message);
  if (result.status !== 0) {
    console.error("[studio] the studio build failed, so the site build stops here");
    process.exit(result.status ?? 1);
  }
} else {
  console.log("[studio] apps/adventure-game-studio/node_modules is missing, so the studio is not rebuilt");
  console.log("[studio] install it once with: npm --prefix apps/adventure-game-studio ci");
}

if (!(await exists(path.join(dist, "index.html")))) {
  /* The site still builds; the tool page then tells the user the studio is down. */
  console.warn("[studio] no studio build found in apps/adventure-game-studio/dist");
  console.warn("[studio] build it with: npm --prefix apps/adventure-game-studio ci");
  console.warn("[studio] then run: npm run studio:site");
  process.exit(0);
}

await rm(target, { recursive: true, force: true });
await cp(dist, target, { recursive: true });
console.log("[studio] the studio is ready at /studio");
