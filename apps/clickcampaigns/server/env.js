// Minimal .env loader (no dependency, works on Node 20+).
// Existing environment variables win, which is how node --env-file behaves.
import fs from "node:fs";
import path from "node:path";

export function loadEnv(file = ".env") {
  const target = path.resolve(process.cwd(), file);
  let raw;
  try {
    raw = fs.readFileSync(target, "utf8");
  } catch {
    return;
  }
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!key || key in process.env) continue;
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}
