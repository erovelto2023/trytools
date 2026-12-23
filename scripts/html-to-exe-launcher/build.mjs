#!/usr/bin/env node
/**
 * Builds the Windows launcher stub for the HTML to EXE tool.
 * Needs the .NET Framework C# compiler (csc.exe), which comes with Windows.
 * Output: public/downloads/html-to-exe/launcher.bin
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const win = process.env.SystemRoot || "C:/Windows";
const candidates = [
  join(win, "Microsoft.NET/Framework64/v4.0.30319/csc.exe"),
  join(win, "Microsoft.NET/Framework/v4.0.30319/csc.exe"),
];
const csc = candidates.find((path) => existsSync(path));
if (!csc) {
  console.error("Could not find csc.exe from the .NET Framework. Build on Windows.");
  process.exit(1);
}
if (!existsSync(join(here, "app.ico"))) {
  console.error("Missing scripts/html-to-exe-launcher/app.ico.");
  process.exit(1);
}

const work = mkdtempSync(join(tmpdir(), "html-to-exe-launcher-"));
const exe = join(work, "launcher.exe");
try {
  const result = spawnSync(
    csc,
    [
      "/nologo",
      "/target:winexe",
      "/platform:anycpu",
      "/optimize+",
      `/win32icon:${join(here, "app.ico")}`,
      `/out:${exe}`,
      "/r:System.dll",
      "/r:System.Windows.Forms.dll",
      "/r:System.IO.Compression.dll",
      "/r:System.IO.Compression.FileSystem.dll",
      "/r:System.Management.dll",
      "/r:System.Web.Extensions.dll",
      join(here, "Program.cs"),
    ],
    { encoding: "utf8" }
  );
  if (result.status !== 0) {
    console.error(result.stdout || "", result.stderr || "");
    process.exit(1);
  }
  const dest = join(root, "public/downloads/html-to-exe/launcher.bin");
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(exe, dest);
  console.log(`launcher.bin built: ${statSync(dest).size} bytes`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
