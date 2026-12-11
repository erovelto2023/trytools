#!/usr/bin/env node
/**
 * Write the site's .env from one small file, so the app has every key.
 *
 * On the server, put this project in place, fill in .env.hostinger, then run:
 *
 *   node scripts/hostinger-env.mjs
 *
 * It reads .env.hostinger (KEY=VALUE lines) and merges it into .env in the
 * project root. Existing keys stay, and a key in .env.hostinger replaces one
 * in .env. Values are never printed. Then restart the app.
 *
 * Use --dir to point at another folder, for a test.
 */
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const REQUIRED = [
  "MONGODB_URI",
  "JWT_SECRET",
  "API_KEY_SECRET",
  "NEXT_PUBLIC_SITE_URL",
  "YOUTUBE_API_KEY",
  "OPENROUTER_API_KEY",
];

const args = process.argv.slice(2);
const dirFlag = args.indexOf("--dir");
const root = dirFlag >= 0 ? path.resolve(args[dirFlag + 1] ?? ".") : process.cwd();
const source = path.join(root, ".env.hostinger");
const target = path.join(root, ".env");

if (!existsSync(source)) {
  console.error(`No ${source}. Copy deploy/hostinger/.env.hostinger.example to ${source} and fill it in.`);
  process.exit(1);
}

/** KEY=VALUE lines to a map. Comments, blank lines and "export " are skipped. */
function parse(text) {
  const values = new Map();
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const body = trimmed.startsWith("export ") ? trimmed.slice(7) : trimmed;
    const split = body.indexOf("=");
    if (split === -1) continue;
    const key = body.slice(0, split).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = body.slice(split + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values.set(key, value);
  }
  return values;
}

const incoming = parse(readFileSync(source, "utf8"));
const existing = existsSync(target) ? parse(readFileSync(target, "utf8")) : new Map();
const merged = new Map([...existing, ...incoming]);

writeFileSync(target, `${[...merged].map(([key, value]) => `${key}=${value}`).join("\n")}\n`, {
  mode: 0o600,
});
try {
  chmodSync(target, 0o600);
} catch {
  /* Windows has no file mode; the write above is enough. */
}

console.log(`Wrote ${target} with ${merged.size} keys.`);
const empty = REQUIRED.filter((key) => !(merged.get(key) ?? "").trim());
if (empty.length > 0) {
  console.log(`Still empty: ${empty.join(", ")}`);
  console.log("Fill these in, or the site will not work.");
} else {
  console.log("All required keys are set.");
}
console.log("Now restart the app in hPanel. Change NEXT_PUBLIC_* values before a build.");
