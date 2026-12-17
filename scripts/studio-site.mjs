/**
 * Put Quest Forge into this site, so the site serves it from /studio
 * with no second server and no extra port.
 *
 * Runs before `next build` (the `prebuild` script). It installs the studio's
 * own dependencies when they are missing, builds it, then copies the build to
 * public/studio. A fresh clone, such as a hosting build, needs no extra step.
 */
import { spawnSync } from "node:child_process";
import { access, cp, rm } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const app = path.join(root, "apps", "adventure-game-studio");
const dist = path.join(app, "dist");
const target = path.join(root, "public", "studio");
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
/* A relative path has no spaces, so a Windows shell keeps it in one piece. */
const prefix = path.relative(root, app);
/* Windows needs a shell to start npm.cmd. */
const shell = process.platform === "win32";

const exists = async (location) => {
  try {
    await access(location);
    return true;
  } catch {
    return false;
  }
};

/* The PDF to Images tool loads this worker from the site root. */
const pdfWorker = path.join(root, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
if (await exists(pdfWorker)) {
  await cp(pdfWorker, path.join(root, "public", "pdf.worker.min.mjs"), { force: true });
}

if (!(await exists(path.join(app, "node_modules")))) {
  console.log("[studio] installing Quest Forge dependencies");
  const install = spawnSync(npm, ["ci", "--prefix", prefix], { stdio: "inherit", shell });
  if (install.status !== 0) {
    console.error("[studio] the studio install failed, so the site build stops here");
    process.exit(install.status ?? 1);
  }
}

console.log("[studio] building Quest Forge for /studio");
const result = spawnSync(npm, ["--prefix", prefix, "run", "build:site"], { stdio: "inherit", shell });
if (result.error) console.error("[studio]", result.error.message);
if (result.status !== 0) {
  console.error("[studio] the studio build failed, so the site build stops here");
  process.exit(result.status ?? 1);
}

if (!(await exists(path.join(dist, "index.html")))) {
  /* The site still builds; the tool page then tells the user the studio is down. */
  console.warn("[studio] no studio build found in apps/adventure-game-studio/dist");
  process.exit(0);
}

await rm(target, { recursive: true, force: true });
await cp(dist, target, { recursive: true });
console.log("[studio] the studio is ready at /studio");
